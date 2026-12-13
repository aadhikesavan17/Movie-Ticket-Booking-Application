import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Pagination from "../Components/Pagination";
import "./Movies.css";

const GATEWAY_URL = "http://localhost:8000";
const MOVIES_PER_PAGE = 4;
const THEATERS_PER_PAGE = 3;

export default function Movies() {
  const [movies, setMovies] = useState([]);
  const [search, setSearch] = useState("");
  const [moviePage, setMoviePage] = useState(1);

  const [selectedMovie, setSelectedMovie] = useState(null);
  const [shows, setShows] = useState([]);
  const [theaterPage, setTheaterPage] = useState(1);

  const [loadingMovies, setLoadingMovies] = useState(true);
  const [loadingShows, setLoadingShows] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const userName = localStorage.getItem("userName") || "Guest";

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  useEffect(() => {
    const fetchMovies = async () => {
      try {
        setLoadingMovies(true);
        const { data } = await axios.get(`${GATEWAY_URL}/api/movies`, {
          headers: authHeaders,
        });
        setMovies(data);
        if (data.length > 0) {
          handleSelectMovie(data[0]);
        }
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.clear();
          navigate("/");
        } else {
          setError("Failed to load movies from gateway.");
        }
      } finally {
        setLoadingMovies(false);
      }
    };
    fetchMovies();
  }, [authHeaders, navigate]);

  const handleSelectMovie = async (movie) => {
    setSelectedMovie(movie);
    setTheaterPage(1);
    setLoadingShows(true);
    setError("");
    try {
      const { data } = await axios.get(
        `${GATEWAY_URL}/api/shows/movie/${movie.id}`,
        { headers: authHeaders }
      );
      setShows(data);
    } catch {
      setShows([]);
      setError("Could not load showtimes for this movie.");
    } finally {
      setLoadingShows(false);
    }
  };

  // Filter + paginate movies
  const filteredMovies = useMemo(() => {
    return movies.filter(
      (m) =>
        m.title.toLowerCase().includes(search.toLowerCase()) ||
        m.genre.toLowerCase().includes(search.toLowerCase())
    );
  }, [movies, search]);

  const paginatedMovies = useMemo(() => {
    const start = (moviePage - 1) * MOVIES_PER_PAGE;
    return filteredMovies.slice(start, start + MOVIES_PER_PAGE);
  }, [filteredMovies, moviePage]);

  // Group shows by theaterName + paginate theaters
  const groupedTheaters = useMemo(() => {
    const map = new Map();
    shows.forEach((show) => {
      const key = show.theaterName || "CineBook Multiplex";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(show);
    });
    return Array.from(map.entries()).map(([theaterName, theaterShows]) => ({
      theaterName,
      shows: theaterShows,
    }));
  }, [shows]);

  const paginatedTheaters = useMemo(() => {
    const start = (theaterPage - 1) * THEATERS_PER_PAGE;
    return groupedTheaters.slice(start, start + THEATERS_PER_PAGE);
  }, [groupedTheaters, theaterPage]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  return (
    <div className="cinebook-page">
      <header className="cinebook-navbar">
        <div className="brand">🎟️ CineBook</div>
        <div className="nav-actions">
          <span className="welcome-text">Hi, {userName}</span>
          <button
            type="button"
            className="nav-btn secondary"
            onClick={() => navigate("/bookings")}
          >
            My Bookings
          </button>
          <button
            type="button"
            className="nav-btn primary"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </header>

      <main className="cinebook-container">
        {error && (
          <p className="status-banner error" role="alert">
            {error}
          </p>
        )}

        {/* Section 1: Paginated Movies Catalog */}
        <section aria-labelledby="movies-heading" className="catalog-section">
          <div className="section-header">
            <h1 id="movies-heading">Now Showing</h1>
            <input
              type="search"
              className="search-input"
              placeholder="Search title or genre..."
              aria-label="Search movies by title or genre"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setMoviePage(1);
              }}
            />
          </div>

          {loadingMovies ? (
            <p className="muted-text">Loading movies...</p>
          ) : paginatedMovies.length === 0 ? (
            <p className="muted-text">No movies found.</p>
          ) : (
            <>
              <div className="movies-grid">
                {paginatedMovies.map((movie) => {
                  const isSelected = selectedMovie?.id === movie.id;
                  return (
                    <article
                      key={movie.id}
                      className={`movie-card ${isSelected ? "selected" : ""}`}
                    >
                      <div className="movie-badge">{movie.language}</div>
                      <h2>{movie.title}</h2>
                      <p className="movie-meta">
                        {movie.genre} • {movie.durationMinutes} mins • ⭐{" "}
                        {movie.rating}
                      </p>
                      <button
                        type="button"
                        className="select-movie-btn"
                        onClick={() => handleSelectMovie(movie)}
                        aria-pressed={isSelected}
                      >
                        {isSelected ? "Viewing Showtimes" : "Select Showtimes"}
                      </button>
                    </article>
                  );
                })}
              </div>

              <Pagination
                currentPage={moviePage}
                totalItems={filteredMovies.length}
                itemsPerPage={MOVIES_PER_PAGE}
                onPageChange={setMoviePage}
                label="Movies pagination"
              />
            </>
          )}
        </section>

        {/* Section 2: Paginated Theaters & Showtimes */}
        {selectedMovie && (
          <section
            aria-labelledby="theaters-heading"
            className="theaters-section"
          >
            <div className="section-header">
              <h2 id="theaters-heading">
                Theaters & Showtimes — {selectedMovie.title}
              </h2>
              <span className="muted-text">
                {groupedTheaters.length} Theater(s)
              </span>
            </div>

            {loadingShows ? (
              <p className="muted-text">Loading theaters...</p>
            ) : paginatedTheaters.length === 0 ? (
              <p className="muted-text">
                No upcoming shows scheduled in the next 7 days.
              </p>
            ) : (
              <>
                <div className="theaters-list">
                  {paginatedTheaters.map((theater) => (
                    <div key={theater.theaterName} className="theater-card">
                      <div className="theater-info">
                        <h3>🏛️ {theater.theaterName}</h3>
                      </div>
                      <div className="showtimes-row">
                        {theater.shows.map((show) => (
                          <button
                            key={show.id}
                            type="button"
                            className="showtime-pill"
                            onClick={() =>
                              navigate(`/shows/${show.id}/seats`, {
                                state: { show, movie: selectedMovie },
                              })
                            }
                          >
                            <span className="show-time">
                              {new Date(show.showTime).toLocaleString([], {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <span className="show-screen">
                              {show.screenName} • ₹{show.ticketPrice}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <Pagination
                  currentPage={theaterPage}
                  totalItems={groupedTheaters.length}
                  itemsPerPage={THEATERS_PER_PAGE}
                  onPageChange={setTheaterPage}
                  label="Theaters pagination"
                />
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}