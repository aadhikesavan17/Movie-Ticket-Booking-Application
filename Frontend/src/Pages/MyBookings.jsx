import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Pagination from "../Components/Pagination";
import "./Movies.css";

const GATEWAY_URL = "http://localhost:8000";
const BOOKINGS_PER_PAGE = 5;

export default function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const userId = localStorage.getItem("userId");

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        setLoading(true);
        const { data } = await axios.get(
          `${GATEWAY_URL}/api/bookings/user/${userId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setBookings(data);
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.clear();
          navigate("/");
        } else {
          setError("Could not fetch booking history.");
        }
      } finally {
        setLoading(false);
      }
    };
    fetchBookings();
  }, [userId, token, navigate]);

  const paginatedBookings = useMemo(() => {
    const start = (page - 1) * BOOKINGS_PER_PAGE;
    return bookings.slice(start, start + BOOKINGS_PER_PAGE);
  }, [bookings, page]);

  return (
    <div className="cinebook-page">
      <header className="cinebook-navbar">
        <div className="brand">🎟️ CineBook</div>
        <button
          type="button"
          className="nav-btn primary"
          onClick={() => navigate("/movies")}
        >
          Browse Movies
        </button>
      </header>

      <main className="cinebook-container">
        <h1>My Bookings</h1>

        {error && (
          <p className="status-banner error" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p className="muted-text">Loading your tickets...</p>
        ) : paginatedBookings.length === 0 ? (
          <p className="muted-text">No bookings yet. Book your first show!</p>
        ) : (
          <>
            <div className="theaters-list">
              {paginatedBookings.map((b) => (
                <div key={b.id} className="theater-card">
                  <div>
                    <h3>Booking #{b.id} • Show #{b.showId}</h3>
                    <p className="movie-meta">
                      Seats: <strong>{b.seatNumbers?.join(", ")}</strong> •
                      Booked on{" "}
                      {new Date(b.bookedAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div className="show-time">₹{b.totalAmount}</div>
                    <span className="movie-badge">{b.status}</span>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              currentPage={page}
              totalItems={bookings.length}
              itemsPerPage={BOOKINGS_PER_PAGE}
              onPageChange={setPage}
              label="Bookings pagination"
            />
          </>
        )}
      </main>
    </div>
  );
}