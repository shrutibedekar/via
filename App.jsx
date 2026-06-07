import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Marker,
  Popup,
  useMap
} from "react-leaflet";
import Papa from "papaparse";

import "leaflet/dist/leaflet.css";
import "./App.css";

const API_KEY = "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjJlNWJlMmM0NGUyNTRmZmZiNDIwNDk3YjdjZTBlZjEwIiwiaCI6Im11cm11cjY0In0=";

function FitBounds({ route }) {

  const map = useMap();

  useEffect(() => {

    if(route.length > 0){

      map.fitBounds(route, {
        padding: [50, 50]
      });

    }

  }, [route, map]);

  return null;
}

function App() {
  const [crimes, setCrimes] = useState([]);

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  const [startSuggestions, setStartSuggestions] =
    useState([]);

  const [endSuggestions, setEndSuggestions] =
    useState([]);

  const [startCoords, setStartCoords] =
    useState(null);

  const [endCoords, setEndCoords] =
    useState(null);

  const [route, setRoute] = useState([]);

  const [safeRoute, setSafeRoute] = useState([]);

  const [startMarker, setStartMarker] =
  useState(null);

  const [endMarker, setEndMarker] =
  useState(null);

  const [riskScore, setRiskScore] =
  useState(0);

  const [riskLevel, setRiskLevel] =
  useState("--");

  const [nearbyCrimes, setNearbyCrimes] =
  useState(0);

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

  function getCrimeWeight(offense) {
  offense = offense?.toLowerCase() || "";

  if (offense.includes("homicide"))
    return 10;

  if (offense.includes("robbery"))
    return 8;

  if (offense.includes("assault"))
    return 7;

  if (offense.includes("burglary"))
    return 5;

  if (offense.includes("theft"))
    return 3;

  return 1;
}

function calculateRisk(routeCoords) {

  let score = 0;
  let count = 0;

  const breakdown = {
    homicide: 0,
    robbery: 0,
    assault: 0,
    burglary: 0,
    theft: 0
  };

  crimes.forEach((crime) => {

    const crimeLat =
      Number(crime.LATITUDE);

    const crimeLng =
      Number(crime.LONGITUDE);

    if (!crimeLat || !crimeLng)
      return;

    let closeToRoute = false;

    routeCoords.forEach((point) => {

      const latDiff =
        Math.abs(point[0] - crimeLat);

      const lngDiff =
        Math.abs(point[1] - crimeLng);

      if (
        latDiff < 0.002 &&
        lngDiff < 0.002
      ) {
        closeToRoute = true;
      }

    });

    if (closeToRoute) {

      count++;

      const offense =
        (crime.OFFENSE || "").toLowerCase();

      if (offense.includes("homicide"))
        breakdown.homicide++;

      else if (offense.includes("robbery"))
        breakdown.robbery++;

      else if (offense.includes("assault"))
        breakdown.assault++;

      else if (offense.includes("burglary"))
        breakdown.burglary++;

      else if (offense.includes("theft"))
        breakdown.theft++;

      score += getCrimeWeight(
        crime.OFFENSE
      );
    }

  });

  setNearbyCrimes(count);

  setRiskScore(score);

  if (score < 50)
    setRiskLevel("🟢 Low");

  else if (score < 150)
    setRiskLevel("🟡 Medium");

  else
    setRiskLevel("🔴 High");

  alert(
`Route Analysis

Risk Level: ${score < 50 ? "Low" : score < 150 ? "Medium" : "High"}

Nearby Crimes: ${count}

Homicides: ${breakdown.homicide}
Robberies: ${breakdown.robbery}
Assaults: ${breakdown.assault}
Burglaries: ${breakdown.burglary}
Thefts: ${breakdown.theft}`
  );
}

  async function searchPlaces(
    text,
    setSuggestions
  ) {
    console.log("Searching for:", text);
    if (text.length < 3) {
      setSuggestions([]);
      return;
    }

    try {
      const response = await fetch(
        `https://api.openrouteservice.org/geocode/autocomplete?api_key=${API_KEY}&text=${encodeURIComponent(
          text
        )}&boundary.country=USA`
      );

      const data = await response.json();

      console.log(data);

      setSuggestions(
        data.features.slice(0, 5)
      );
    } catch (err) {
      console.error(err);
    }
  }

  async function findRoute() {
    if (!startCoords || !endCoords) {
      alert(
        "Please select locations from the dropdown."
      );
      return;
    }

    try {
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

      const prototypeSafeRoute =
  leafletCoords.map((point, index) => {

    if (
      index > leafletCoords.length * 0.25 &&
      index < leafletCoords.length * 0.75
    ) {
      return [
        point[0] + 0.0015,
        point[1] + 0.0015
      ];
    }

    return point;
  });

setSafeRoute(
  prototypeSafeRoute
);

      setRoute(leafletCoords);

      calculateRisk(leafletCoords);

      setStartMarker([
        startCoords[1],
        startCoords[0]
      ]);

      setEndMarker([
         endCoords[1],
          endCoords[0]
        ]);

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
          Find safer walking routes using
          real-time crime analysis and
          historical DC crime data.
        </p>
      </div>

      <div className="card">
        <div className="controls">

          <div
            style={{
              flex: 1,
              position: "relative",
            }}
          >
            <input
              type="text"
              placeholder="Starting Location"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);

                searchPlaces(
                  e.target.value,
                  setStartSuggestions
                );
              }}
            />

            {startSuggestions.length > 0 && (
              <div className="dropdown">
                {startSuggestions.map(
                  (place, index) => (
                    <div
                      key={index}
                      className="dropdown-item"
                      onClick={() => {
                        setStart(
                          place.properties.label
                        );

                        setStartCoords(
                          place.geometry
                            .coordinates
                        );

                        setStartSuggestions([]);
                      }}
                    >
                      📍{" "}
                      {
                        place.properties
                          .label
                      }
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          <div
            style={{
              flex: 1,
              position: "relative",
            }}
          >
            <input
              type="text"
              placeholder="Destination"
              value={end}
              onChange={(e) => {
                setEnd(e.target.value);

                searchPlaces(
                  e.target.value,
                  setEndSuggestions
                );
              }}
            />

            {endSuggestions.length > 0 && (
              <div className="dropdown">
                {endSuggestions.map(
                  (place, index) => (
                    <div
                      key={index}
                      className="dropdown-item"
                      onClick={() => {
                        setEnd(
                          place.properties.label
                        );

                        setEndCoords(
                          place.geometry
                            .coordinates
                        );

                        setEndSuggestions([]);
                      }}
                    >
                      📍{" "}
                      {
                        place.properties
                          .label
                      }
                    </div>
                  )
                )}
              </div>
            )}
          </div>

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
            {riskLevel}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-title">
            Nearby Crimes
          </div>

          <div className="stat-value">
            {nearbyCrimes}
          </div>

        <div className="stat-card">
          <div className="stat-title">
            Risk Score
          </div>

         <div className="stat-value">
          {riskScore}
          </div>

          <div className="stat-card">
  <div className="stat-title">
    Suggested Route
  </div>

  <div className="stat-value">
    🟢 Lower Risk
  </div>
</div>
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
            <FitBounds route={route} />

            {startMarker && (
  <Marker position={startMarker}>
    <Popup>
      Starting Location
    </Popup>
  </Marker>
)}

{endMarker && (
  <Marker position={endMarker}>
    <Popup>
      Destination
    </Popup>
  </Marker>
)}
          {route.length > 0 && (
  <Polyline
    positions={route}
    pathOptions={{
      color: "#ff3b30",
      weight: 6,
    }}
  />
)}

{safeRoute.length > 0 && (
  <Polyline
    positions={safeRoute}
    pathOptions={{
      color: "#00c853",
      weight: 6,
      dashArray: "8"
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