import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import "./SeatSelection.css";

const GATEWAY_URL = "http://localhost:8000";

export default function SeatSelection() {
  const { showId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");
  const userId = Number(localStorage.getItem("userId"));
  const show = state?.show;
  const movie = state?.movie;
  const ticketPrice = show?.ticketPrice ?? 250.0;

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    }),
    [token]
  );

  const fetchSeats = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await axios.get(
        `${GATEWAY_URL}/api/shows/${showId}/seats`,
        { headers: authHeaders }
      );
      setSeats(data);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.clear();
        navigate("/");
      } else {
        setError("Failed to load seats for this show.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeats();
  }, [showId]);

  const toggleSeat = (seat) => {
    if (seat.status === "BOOKED") return;
    setSelectedSeats((prev) =>
      prev.includes(seat.seatNumber)
        ? prev.filter((s) => s !== seat.seatNumber)
        : [...prev, seat.seatNumber]
    );
  };

  // Group 30 seats into rows (A, B, C) sorted numerically (1..10)
  const seatsByRow = useMemo(() => {
    const groups = {};
    seats.forEach((seat) => {
      const row = seat.seatNumber.charAt(0);
      if (!groups[row]) groups[row] = [];
      groups[row].push(seat);
    });
    Object.keys(groups).forEach((row) => {
      groups[row].sort(
        (a, b) =>
          Number(a.seatNumber.slice(1)) - Number(b.seatNumber.slice(1))
      );
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [seats]);

  const handleConfirmBooking = async () => {
    if (selectedSeats.length === 0) return;
    setBookingLoading(true);
    setError("");

    try {
      await axios.post(
        `${GATEWAY_URL}/api/bookings`,
        {
          userId,
          showId: Number(showId),
          seatNumbers: selectedSeats,
          ticketPrice,
        },
        { headers: authHeaders }
      );
      navigate("/bookings");
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        "One or more selected seats were just booked. Refreshing seats...";
      setError(msg);
      setSelectedSeats([]);
      await fetchSeats();
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="cinebook-page">
      <header className="cinebook-navbar">
        <button
          type="button"
          className="nav-btn secondary"
          onClick={() => navigate("/movies")}
        >
          ← Back to Movies
        </button>
        <div className="brand">🎟️ Select Seats</div>
        <button
          type="button"
          className="nav-btn secondary"
          onClick={() => navigate("/bookings")}
        >
          My Bookings
        </button>
      </header>

      <main className="cinebook-container seat-container">
        <div className="show-summary-card">
          <h1>{movie?.title || `Show #${showId}`}</h1>
          <p className="muted-text">
            {show
              ? `${show.theaterName} (${show.screenName}) • ${new Date(
                  show.showTime
                ).toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })} • ₹${ticketPrice} / seat`
              : `Ticket Price: ₹${ticketPrice} / seat`}
          </p>
        </div>

        {error && (
          <p className="status-banner error" role="alert">
            {error}
          </p>
        )}

        <div className="screen-indicator" aria-hidden="true">
          SCREEN THIS WAY
        </div>

        {loading ? (
          <p className="muted-text">Loading 30-seat layout...</p>
        ) : (
          <div className="seat-grid-wrapper" role="group" aria-label="Seat map">
            {seatsByRow.map(([rowLabel, rowSeats]) => (
              <div key={rowLabel} className="seat-row">
                <span className="row-label">{rowLabel}</span>
                <div className="row-seats">
                  {rowSeats.map((seat) => {
                    const isBooked = seat.status === "BOOKED";
                    const isSelected = selectedSeats.includes(seat.seatNumber);
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        disabled={isBooked}
                        aria-pressed={isSelected}
                        aria-label={`Seat ${seat.seatNumber} ${
                          isBooked
                            ? "Booked"
                            : isSelected
                            ? "Selected"
                            : "Available"
                        }`}
                        className={`seat-btn ${
                          isBooked
                            ? "booked"
                            : isSelected
                            ? "selected"
                            : "available"
                        }`}
                        onClick={() => toggleSeat(seat)}
                      >
                        {seat.seatNumber}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="seat-legend">
          <span>
            <i className="legend-box available" /> Available
          </span>
          <span>
            <i className="legend-box selected" /> Selected
          </span>
          <span>
            <i className="legend-box booked" /> Booked
          </span>
        </div>

        <div className="checkout-bar">
          <div>
            <strong>Selected:</strong>{" "}
            {selectedSeats.length > 0 ? selectedSeats.join(", ") : "None"}
            <div className="total-price">
              Total: ₹{(selectedSeats.length * ticketPrice).toFixed(2)}
            </div>
          </div>
          <button
            type="button"
            className="confirm-booking-btn"
            disabled={selectedSeats.length === 0 || bookingLoading}
            onClick={handleConfirmBooking}
          >
            {bookingLoading
              ? "Locking & Confirming..."
              : `Confirm Booking (${selectedSeats.length})`}
          </button>
        </div>
      </main>
    </div>
  );
}