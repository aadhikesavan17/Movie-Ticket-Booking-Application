package com.cinebook.movieservice.repository;

import com.cinebook.movieservice.entity.Show;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;

public interface ShowRepository extends JpaRepository<Show, Long> {
    List<Show> findByMovieIdAndShowTimeBetweenOrderByShowTimeAsc(
            Long movieId, LocalDateTime start, LocalDateTime end);
}