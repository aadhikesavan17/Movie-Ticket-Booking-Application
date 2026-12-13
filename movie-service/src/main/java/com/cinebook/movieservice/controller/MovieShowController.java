package com.cinebook.movieservice.controller;

import com.cinebook.movieservice.entity.Movie;
import com.cinebook.movieservice.entity.Seat;
import com.cinebook.movieservice.entity.Show;
import com.cinebook.movieservice.repository.MovieRepository;
import com.cinebook.movieservice.repository.SeatRepository;
import com.cinebook.movieservice.repository.ShowRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class MovieShowController {

    private final MovieRepository movieRepository;
    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;

    public MovieShowController(MovieRepository movieRepository,
                               ShowRepository showRepository,
                               SeatRepository seatRepository) {
        this.movieRepository = movieRepository;
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
    }

    @GetMapping("/movies")
    @Cacheable(value = "movies")
    public List<Movie> getAllMovies() {
        return movieRepository.findAll();
    }

    @PostMapping("/movies")
    @CacheEvict(value = "movies", allEntries = true)
    public Movie createMovie(@RequestBody Movie movie) {
        return movieRepository.save(movie);
    }

    @GetMapping("/shows/movie/{movieId}")
    public List<Show> getShowsByMovie(@PathVariable Long movieId) {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime next7Days = now.plusDays(7);
        return showRepository.findByMovieIdAndShowTimeBetweenOrderByShowTimeAsc(movieId, now, next7Days);
    }

    @PostMapping("/shows")
    public Show createShow(@RequestParam Long movieId, @RequestBody Show showRequest) {
        Movie movie = movieRepository.findById(movieId).orElseThrow();
        showRequest.setMovie(movie);
        Show savedShow = showRepository.save(showRequest);

        // Auto-generate 30 seats (Rows A-C, Seats 1-10)
        List<Seat> seats = new ArrayList<>();
        for (char row : new char[]{'A', 'B', 'C'}) {
            for (int num = 1; num <= 10; num++) {
                Seat seat = new Seat();
                seat.setShow(savedShow);
                seat.setSeatNumber(row + String.valueOf(num));
                seat.setStatus("AVAILABLE");
                seats.add(seat);
            }
        }
        seatRepository.saveAll(seats);
        return savedShow;
    }

    @GetMapping("/shows/{showId}/seats")
    @Cacheable(value = "showSeats", key = "#showId")
    public List<Seat> getSeatsForShow(@PathVariable Long showId) {
        return seatRepository.findByShowId(showId);
    }

    // Internal endpoint called by booking-service (8003) to mark seats BOOKED & evict Redis cache
    @PutMapping("/shows/{showId}/seats/book")
    @CacheEvict(value = "showSeats", key = "#showId")
    public ResponseEntity<?> markSeatsBooked(@PathVariable Long showId, @RequestBody List<String> seatNumbers) {
        List<Seat> seats = seatRepository.findByShowIdAndSeatNumberIn(showId, seatNumbers);
        if (seats.size() != seatNumbers.size()) {
            return ResponseEntity.badRequest().body(Map.of("error", "One or more seats not found"));
        }
        for (Seat seat : seats) {
            if (!"AVAILABLE".equals(seat.getStatus())) {
                return ResponseEntity.status(409).body(Map.of("error", "Seat already booked: " + seat.getSeatNumber()));
            }
            seat.setStatus("BOOKED");
        }
        seatRepository.saveAll(seats);
        return ResponseEntity.ok(Map.of("message", "Seats booked successfully"));
    }
}