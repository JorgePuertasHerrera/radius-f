import { useEffect, useState, useMemo } from "react";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

const MADRID = [40.4168, -3.7038];

// Configuración de colores e iconos por categoría/segmento
const CATEGORY_STYLES = {
  Music: { color: "#30d158", icon: "🎵", label: "Música" },
  Arts: { color: "#0a84ff", icon: "🎭", label: "Artes y Teatro" },
  Sports: { color: "#ff9f0a", icon: "⚽", label: "Deportes" },
  Family: { color: "#ff375f", icon: "🎪", label: "Familiar" },
  Film: { color: "#bf5af2", icon: "🎬", label: "Cine" },
  Default: { color: "#64d2ff", icon: "✨", label: "Otros" },
};

function getCategoryConfig(segment) {
  if (!segment) return CATEGORY_STYLES.Default;
  const foundKey = Object.keys(CATEGORY_STYLES).find((key) =>
    segment.toLowerCase().includes(key.toLowerCase())
  );
  return CATEGORY_STYLES[foundKey] || CATEGORY_STYLES.Default;
}

function getMarkerPosition(event, events) {
  const sameVenueEvents = events.filter(
    (otherEvent) =>
      otherEvent.latitude === event.latitude &&
      otherEvent.longitude === event.longitude
  );

  if (sameVenueEvents.length === 1) {
    return [event.latitude, event.longitude];
  }

  const index = sameVenueEvents.findIndex(
    (otherEvent) => otherEvent.id === event.id
  );

  const angle = (2 * Math.PI * index) / sameVenueEvents.length;
  const separation = 0.0002;

  return [
    Number(event.latitude) + Math.sin(angle) * separation,
    Number(event.longitude) + Math.cos(angle) * separation,
  ];
}

function App() {
  const [position] = useState(MADRID);
  const [radiusKm, setRadiusKm] = useState(60);
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [error, setError] = useState("");
  
  // Menú y Secciones ("map", "favorites", "blog", "reviews", "contact")
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("map");

  // Filtros de categoría y búsqueda de texto
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Sistema de Favoritos persistente en localStorage
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem("radius_favorites");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("radius_favorites", JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (event, e) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const exists = prev.some((item) => item.id === event.id);
      if (exists) {
        return prev.filter((item) => item.id !== event.id);
      } else {
        return [...prev, event];
      }
    });
  };

  // Carga de eventos desde la API según el radio seleccionado
  useEffect(() => {
    async function loadEvents() {
      try {
        setError("");
        const response = await fetch(
          `http://127.0.0.1:8000/api/events/?lat=${position[0]}&lng=${position[1]}&radius=${radiusKm}`
        );

        if (!response.ok) {
          throw new Error("No se pudieron cargar los eventos.");
        }

        setEvents(await response.json());
      } catch (error) {
        setError(error.message);
      }
    }

    loadEvents();
  }, [position, radiusKm]);

  // Categorías únicas
  const availableCategories = useMemo(() => {
    const cats = new Set(events.map((e) => e.segment).filter(Boolean));
    return Array.from(cats);
  }, [events]);

  // Filtrado combinado (Categoría + Búsqueda de texto)
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      const matchesCategory = selectedCategory === "ALL" || e.segment === selectedCategory;
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        !searchQuery ||
        e.name.toLowerCase().includes(query) ||
        (e.venue_name && e.venue_name.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    });
  }, [events, selectedCategory, searchQuery]);

  return (
    <main className="app-container">
      {/* NAVBAR SUPERIOR */}
      <header className="navbar">
        <div className="brand" onClick={() => setActiveSection("map")}>
          <span className="brand-dot" />
          <h1>radius</h1>
        </div>

        <div className="menu-container">
          <button 
            className="menu-toggle-btn" 
            onClick={() => setMenuOpen(!menuOpen)}
          >
            Menú ▾
          </button>

          {menuOpen && (
            <nav className="dropdown-menu">
              <button onClick={() => { setActiveSection("map"); setMenuOpen(false); }}>
                🗺️ Explorador de Mapa
              </button>
              <button onClick={() => { setActiveSection("favorites"); setMenuOpen(false); }}>
                ⭐️ Mis Favoritos ({favorites.length})
              </button>
              <button onClick={() => { setActiveSection("blog"); setMenuOpen(false); }}>
                📝 Blog de Noticias
              </button>
              <button onClick={() => { setActiveSection("reviews"); setMenuOpen(false); }}>
                ⭐ Reseñas de Shows
              </button>
              <button onClick={() => { setActiveSection("contact"); setMenuOpen(false); }}>
                ✉️ Contacto
              </button>
            </nav>
          )}
        </div>
      </header>

      {/* 1. SECCIÓN MAPA */}
      {activeSection === "map" && (
        <div className="app">
          <section className="sidebar">
            {/* Widget de Clima */}
            <div className="weather-widget">
              <span>🌤️ Madrid · 26°C</span>
              <span className="weather-status">Despejado</span>
            </div>

            <p className="subtitle">Eventos cerca de ti</p>

            {/* Selector de Radio de Distancia */}
            <div className="radius-selector">
              <label>Radio de búsqueda:</label>
              <div className="radius-buttons">
                {[15, 30, 60, 100].map((r) => (
                  <button
                    key={r}
                    className={`radius-btn ${radiusKm === r ? "active" : ""}`}
                    onClick={() => setRadiusKm(r)}
                  >
                    {r} km
                  </button>
                ))}
              </div>
            </div>

            {/* Buscador de Texto */}
            <div className="search-box">
              <input
                type="text"
                placeholder="Buscar artista o recinto..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button className="clear-search" onClick={() => setSearchQuery("")}>×</button>
              )}
            </div>

            {/* Filtros de Categorías */}
            <div className="filter-container">
              <button
                className={`filter-chip ${selectedCategory === "ALL" ? "active" : ""}`}
                onClick={() => setSelectedCategory("ALL")}
              >
                Todos ({events.length})
              </button>
              {availableCategories.map((cat) => {
                const config = getCategoryConfig(cat);
                return (
                  <button
                    key={cat}
                    className={`filter-chip ${selectedCategory === cat ? "active" : ""}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {config.icon} {cat}
                  </button>
                );
              })}
            </div>

            <p className="event-count">
              Mostrando {filteredEvents.length} eventos en {radiusKm} km
            </p>
            {error && <p className="error">{error}</p>}

            <div className="event-list">
              {filteredEvents.map((event) => {
                const config = getCategoryConfig(event.segment);
                const isFav = favorites.some((f) => f.id === event.id);
                return (
                  <button
                    className="event-card"
                    key={event.id}
                    onClick={() => setSelectedEvent(event)}
                  >
                    <div className="card-top-row">
                      <span className="event-category" style={{ color: config.color }}>
                        {config.icon} {event.segment || "Evento"}
                      </span>
                      <span
                        className={`fav-star ${isFav ? "active" : ""}`}
                        onClick={(e) => toggleFavorite(event, e)}
                        title="Guardar en favoritos"
                      >
                        {isFav ? "★" : "☆"}
                      </span>
                    </div>
                    <strong>{event.name}</strong>
                    <span>{event.venue_name}</span>
                    <span>
                      {event.distance_km ?? "—"} km ·{" "}
                      {new Date(event.start_datetime).toLocaleDateString("es-ES")}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="map-area">
            <MapContainer
              center={position}
              zoom={12}
              className="map"
              key={`${position[0]}-${position[1]}-${radiusKm}`}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              />

              {filteredEvents.map((event) => {
                const config = getCategoryConfig(event.segment);
                return (
                  <CircleMarker
                    key={event.id}
                    center={getMarkerPosition(event, filteredEvents)}
                    radius={9}
                    pathOptions={{
                      className: "event-marker",
                      color: "#ffffff",
                      fillColor: config.color,
                      fillOpacity: 1,
                    }}
                    eventHandlers={{ click: () => setSelectedEvent(event) }}
                  >
                    <Popup>
                      <strong>{config.icon} {event.name}</strong>
                      <br />
                      {event.venue_name}
                      <br />
                      A {event.distance_km} km
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>

            {selectedEvent && (
              <article className="event-detail">
                <button className="close" onClick={() => setSelectedEvent(null)}>
                  ×
                </button>
                <div className="detail-header-row">
                  <span className="event-category" style={{ color: getCategoryConfig(selectedEvent.segment).color }}>
                    {getCategoryConfig(selectedEvent.segment).icon} {selectedEvent.segment}
                  </span>
                  <span
                    className={`fav-star large ${favorites.some((f) => f.id === selectedEvent.id) ? "active" : ""}`}
                    onClick={(e) => toggleFavorite(selectedEvent, e)}
                  >
                    {favorites.some((f) => f.id === selectedEvent.id) ? "★ Favorito" : "☆ Guardar"}
                  </span>
                </div>
                <h2>{selectedEvent.name}</h2>
                <p>{selectedEvent.venue_name}</p>
                <p>
                  {new Date(selectedEvent.start_datetime).toLocaleString("es-ES")}
                </p>
                <div className="detail-actions">
                  {selectedEvent.ticket_url && (
                    <a href={selectedEvent.ticket_url} target="_blank" rel="noreferrer" className="btn-primary">
                      Ver entradas
                    </a>
                  )}
                  {selectedEvent.latitude && selectedEvent.longitude && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${selectedEvent.latitude},${selectedEvent.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-route"
                    >
                      🧭 Cómo llegar
                    </a>
                  )}
                </div>
              </article>
            )}
          </section>
        </div>
      )}

      {/* 2. SECCIÓN FAVORITOS */}
      {activeSection === "favorites" && (
        <section className="content-section">
          <h2>Mis Favoritos</h2>
          <p className="subtitle">Tus eventos guardados para no perderte nada.</p>

          {favorites.length === 0 ? (
            <p className="empty-state">Aún no has guardado ningún evento. Haz clic en la estrella (☆) de cualquier evento en el mapa.</p>
          ) : (
            <div className="blog-grid">
              {favorites.map((event) => {
                const config = getCategoryConfig(event.segment);
                return (
                  <div className="blog-post-card" key={event.id}>
                    <div className="blog-badge" style={{ color: config.color, background: `${config.color}20` }}>
                      {config.icon} {event.segment || "EVENTO"}
                    </div>
                    <h3>{event.name}</h3>
                    <p className="blog-date">📍 {event.venue_name} · {event.distance_km ?? "—"} km</p>
                    <p className="blog-excerpt">
                      {new Date(event.start_datetime).toLocaleString("es-ES")}
                    </p>
                    <div className="fav-card-actions">
                      {event.ticket_url && (
                        <a href={event.ticket_url} target="_blank" rel="noreferrer" className="read-more">
                          Comprar Entradas →
                        </a>
                      )}
                      <button className="remove-fav-btn" onClick={(e) => toggleFavorite(event, e)}>
                        Eliminar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. SECCIÓN BLOG DE NOTICIAS */}
      {activeSection === "blog" && (
        <section className="content-section">
          <h2>Blog de Radius</h2>
          <p className="subtitle">Últimas novedades, anuncios de artistas y la actualidad cultural.</p>
          
          <div className="blog-grid">
            <article className="blog-post-card">
              <div className="blog-badge">Destacado</div>
              <h3>Los 5 conciertos que no te puedes perder este mes en Madrid</h3>
              <p className="blog-date">5 de Agosto, 2026 · Redacción Radius</p>
              <p className="blog-excerpt">La agenda de conciertos viene cargada de grandes nombres internacionales y propuestas emergentes underground que pasarán por los principales recintos...</p>
              <span className="read-more">Leer artículo completo →</span>
            </article>

            <article className="blog-post-card">
              <div className="blog-badge">Festivales</div>
              <h3>Cómo prepararse para la temporada de macrofestivales de verano</h3>
              <p className="blog-date">2 de Agosto, 2026 · Laura Gómez</p>
              <p className="blog-excerpt">Consejos de supervivencia, logística de transporte y qué tener en cuenta para exprimir al máximo los festivales al aire libre...</p>
              <span className="read-more">Leer artículo completo →</span>
            </article>

            <article className="blog-post-card">
              <div className="blog-badge">Entrevistas</div>
              <h3>Entrevista exclusiva con los promotores de la escena electrónica local</h3>
              <p className="blog-date">28 de Julio, 2026 · Carlos M.</p>
              <p className="blog-excerpt">Hablamos sobre la evolución de los clubs nocturnos, la acústica en salas medianas y el futuro del entretenimiento en directo...</p>
              <span className="read-more">Leer artículo completo →</span>
            </article>
          </div>
        </section>
      )}

      {/* 4. SECCIÓN RESEÑAS DE SHOWS */}
      {activeSection === "reviews" && (
        <section className="content-section">
          <h2>Reseñas de Shows</h2>
          <p className="subtitle">Análisis detallados y puntuaciones de los directos más sonados.</p>
          
          <div className="reviews-grid">
            {events.slice(0, 4).map((event, idx) => {
              const config = getCategoryConfig(event.segment);
              const ratings = ["★★★★★ (5/5)", "★★★★☆ (4.5/5)", "★★★★★ (5/5)", "★★★★☆ (4/5)"];
              const reviewTexts = [
                "Una puesta en escena impecable. El sonido en el recinto estuvo a la altura y la conexión con el público fue absoluta.",
                "Impresionante despliegue visual. Aunque hubo un pequeño retraso, el concierto compensó con creces.",
                "Energía pura de principio a fin. Repertorio equilibrado entre clásicos y temas nuevos.",
                "Una experiencia muy inmersiva. Sonido envolvente y acústica perfecta en el venue."
              ];

              return (
                <div className="review-card" key={event.id}>
                  <div className="review-header">
                    <span className="event-category" style={{ color: config.color }}>
                      {config.icon} {event.segment || "SHOW"}
                    </span>
                    <span className="review-rating">{ratings[idx % ratings.length]}</span>
                  </div>
                  <h3>{event.name}</h3>
                  <p className="review-venue">📍 {event.venue_name}</p>
                  <p className="review-body">"{reviewTexts[idx % reviewTexts.length]}"</p>
                  <div className="review-footer">
                    <span>Reseñado por Radius</span>
                    {event.ticket_url && (
                      <a href={event.ticket_url} target="_blank" rel="noreferrer">
                        Ver Info
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. SECCIÓN CONTACTO */}
      {activeSection === "contact" && (
        <section className="content-section">
          <h2>Contacto</h2>
          <p className="subtitle">¿Tienes dudas, sugerencias o quieres enviarnos press kits? Escríbenos.</p>
          
          <form className="contact-form" onSubmit={(e) => { e.preventDefault(); alert("¡Mensaje enviado con éxito!"); }}>
            <div className="form-group">
              <label>Tu Nombre</label>
              <input type="text" placeholder="Ej. Ana García" required />
            </div>
            <div className="form-group">
              <label>Correo Electrónico</label>
              <input type="email" placeholder="correo@ejemplo.com" required />
            </div>
            <div className="form-group">
              <label>Mensaje</label>
              <textarea rows="4" placeholder="Escribe tu mensaje aquí..." required></textarea>
            </div>
            <button type="submit" className="submit-btn">Enviar Mensaje</button>
          </form>
        </section>
      )}
    </main>
  );
}

export default App;