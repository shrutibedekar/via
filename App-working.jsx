import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
} from "react-leaflet";
import Papa from "papaparse";

import "leaflet/dist/leaflet.css";
import "./App.css";

const API_KEY = "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjJlNWJlMmM0NGUyNTRmZmZiNDIwNDk3YjdjZTBlZjEwIiwiaCI6Im11cm11cjY0In0=";

function App() {
  const [crimes, setCrimes] = useState([]);

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const [route, setRoute] = useState([]);

  useEffect(() => {
    fetch("/crime.csv")
      .then((response) => response.text())
      .then((text) => {
        Papa.parse(text, {
          header: true,
          complete: (results) => {
            setCrimes(results.data);
          },
        });
      });
  }, []);

  function getCrimeColor(offense) {
    offense = offense?.toLowerCase() || "";

    if (offense.includes("homicide"))
      return "#ff3b30";

    if (offense.includes("assault"))
      return "#ff9500";

    if (offense.includes("robbery"))
      return "#ffd60a";

    if (offense.includes("burglary"))
      return "#af52de";

    return "#3b82f6";
  }

  async function geocode(address) {
    const response = await fetch(
      `https://api.openrouteservice.org/geocode/search?api_key=${API_KEY}&text=${encodeURIComponent(
        address
      )}`
    );

    const data = await response.json();

    return data.features[0].geometry.coordinates;
  }

  async function findRoute() {
    try {
      const startCoords = await geocode(start);
      const endCoords = await geocode(end);

      const response = await fetch(
        "https://api.openrouteservice.org/v2/directions/foot-walking/geojson",
        {
          method: "POST",

          headers: {
            Authorization: API_KEY,
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            coordinates: [
              startCoords,
              endCoords,
            ],
          }),
        }
      );

      const data = await response.json();

      const routeCoords =
        data.features[0].geometry.coordinates;

      const leafletCoords = routeCoords.map(
        (coord) => [coord[1], coord[0]]
      );

      setRoute(leafletCoords);
    } catch (error) {
      console.error(error);
      alert("Could not find route.");
    }
  }

  return (
    <div className="app">
      <div className="hero">
        <h1>🛡️ SafePath DC</h1>

        <p>
          Find safer walking routes using real-time
          crime analysis and historical DC crime data.
        </p>
      </div>

      <div className="card">
        <div className="controls">
          <input
            type="text"
            placeholder="Starting Location"
            value={start}
            onChange={(e) =>
              setStart(e.target.value)
            }
          />

          <input
            type="text"
            placeholder="Destination"
            value={end}
            onChange={(e) =>
              setEnd(e.target.value)
            }
          />

          <button onClick={findRoute}>
            Find Safe Route
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="stat-card">
          <div className="stat-title">
            Crimes Loaded
          </div>

          <div className="stat-value">
            {crimes.length.toLocaleString()}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-title">
            Route Risk
          </div>

          <div className="stat-value">
            --
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-title">
            Time Saved
          </div>

          <div className="stat-value">
            --
          </div>
        </div>
      </div>

      <div className="map-card">
        <MapContainer
          center={[38.9072, -77.0369]}
          zoom={12}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {route.length > 0 && (
            <Polyline
              positions={route}
              pathOptions={{
                color: "#00c853",
                weight: 6,
              }}
            />
          )}

          {crimes.slice(0, 500).map((crime, index) => {
            const lat = Number(crime.LATITUDE);
            const lng = Number(crime.LONGITUDE);

            if (!lat || !lng) return null;

            return (
              <CircleMarker
                key={index}
                center={[lat, lng]}
                radius={4}
                pathOptions={{
                  color: getCrimeColor(
                    crime.OFFENSE
                  ),
                  fillOpacity: 0.8,
                }}
              />
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}

export default App;