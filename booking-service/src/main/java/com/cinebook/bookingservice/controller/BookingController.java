package com.cinebook.bookingservice.controller;

import com.cinebook.bookingservice.dto.BookingRequest;
import com.cinebook.bookingservice.entity.Booking;
import com.cinebook.bookingservice.repository.BookingRepository;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingRepository bookingRepository;
    private final StringRedisTemplate redisTemplate;
    private final RestClient movieServiceRestClient;

    public BookingController(BookingRepository bookingRepository,
                             StringRedisTemplate redisTemplate,
                             RestClient movieServiceRestClient) {
        this.bookingRepository = bookingRepository;
        this.redisTemplate = redisTemplate;
        this.movieServiceRestClient = movieServiceRestClient;
    }

    @PostMapping
    public ResponseEntity<?> createBooking(@RequestBody BookingRequest request) {
        if (request.getShowId() == null || request.getSeatNumbers() == null || request.getSeatNumbers().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "showId and seatNumbers are required"));
        }

        List<String> acquiredLockKeys = new ArrayList<>();

        try {
            // 1. Acquire atomic Redis lock (SET NX EX 30s) for every requested seat
            for (String seat : request.getSeatNumbers()) {
                String lockKey = "lock:show:" + request.getShowId() + ":seat:" + seat;
                Boolean locked = redisTemplate.opsForValue()
                        .setIfAbsent(lockKey, String.valueOf(request.getUserId()), Duration.ofSeconds(30));

                if (!Boolean.TRUE.equals(locked)) {
                    return ResponseEntity.status(HttpStatus.CONFLICT)
                            .body(Map.of("error", "Seat " + seat + " is currently locked by another user"));
                }
                acquiredLockKeys.add(lockKey);
            }

            // 2. Call movie-service (8002) to mark seats BOOKED & evict Redis showSeats cache
            movieServiceRestClient.put()
                    .uri("/api/shows/{showId}/seats/book", request.getShowId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request.getSeatNumbers())
                    .retrieve()
                    .toBodilessEntity();

            // 3. Persist booking in cinebook_bookings MySQL database
            double pricePerSeat = request.getTicketPrice() != null ? request.getTicketPrice() : 250.0;
            Booking booking = new Booking();
            booking.setUserId(request.getUserId());
            booking.setShowId(request.getShowId());
            booking.setSeatNumbers(request.getSeatNumbers());
            booking.setTotalAmount(pricePerSeat * request.getSeatNumbers().size());
            booking.setStatus("CONFIRMED");
            booking.setBookedAt(LocalDateTime.now());

            Booking saved = bookingRepository.save(booking);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);

        } catch (HttpClientErrorException e) {
            return ResponseEntity.status(e.getStatusCode())
                    .body(Map.of("error", e.getResponseBodyAsString()));
        } finally {
            // 4. Release all acquired Redis locks
            if (!acquiredLockKeys.isEmpty()) {
                redisTemplate.delete(acquiredLockKeys);
            }
        }
    }

    @GetMapping("/user/{userId}")
    public List<Booking> getUserBookings(@PathVariable Long userId) {
        return bookingRepository.findByUserIdOrderByBookedAtDesc(userId);
    }

    @GetMapping("/{bookingId}")
    public ResponseEntity<Booking> getBookingById(@PathVariable Long bookingId) {
        return bookingRepository.findById(bookingId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}