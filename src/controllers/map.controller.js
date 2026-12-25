import axios from "axios";
import config from "../configs/config.js";

async function geocodeAddress(address) {
  const response = await axios.get(config.COORDINATES_API, {
    params: {
      q: address,
      format: "json",
      limit: 1,
    },
    headers: {
      "User-Agent": "RideOne/1.0",
    },
  });

  if (!response.data.length) {
    throw new Error(`Location not found for: ${address}`);
  }

  const result = response.data[0];

  return {
    lat: Number(result.lat),
    lng: Number(result.lon),
    display_name: result.display_name,
  };
}

export async function getCoordinates(req, res) {
  try {
    const { address } = req.body;

    // * Validate required fields

    if (!address) {
      return res.status(400).send("Address is required");
    }

    const normalizedAddress = address.trim();

    if (!normalizedAddress) {
      return res.status(400).send("Address cannot be empty");
    }

    // * Fetch coordinates from the geocoding API

    const coordinates = await geocodeAddress(normalizedAddress);

    res.status(200).send({
      message: "Coordinates fetched successfully",
      address: normalizedAddress,
      coordinates,
    });
  } catch (error) {
    console.error("GET COORDINATES ERROR:", error);

    return res.status(500).send({
      message: "BE - Error fetching coordinates",
      error: error.message,
    });
  }
}

export async function getDistanceTime(req, res) {
  try {
    const { origin, destination } = req.body;

    // * Validate required fields

    if (!origin || !destination) {
      return res.status(400).send("Origin and destination are required");
    }

    const normalizedOrigin = origin.trim();
    const normalizedDestination = destination.trim();

    if (!normalizedOrigin || !normalizedDestination) {
      return res.status(400).send("Origin and destination cannot be empty");
    }

    // * Geocode both addresses into coordinates

    const originCoords = await geocodeAddress(normalizedOrigin);
    const destinationCoords = await geocodeAddress(normalizedDestination);

    // * Fetch route distance and duration from OSRM
    // * OSRM expects coordinates as "lng,lat" (note: longitude first)

    const url = `${config.DISTANCE_API}/${originCoords.lng},${originCoords.lat};${destinationCoords.lng},${destinationCoords.lat}`;

    const response = await axios.get(url, {
      params: {
        overview: "false",
      },
    });

    if (response.data.code !== "Ok" || !response.data.routes.length) {
      return res.status(404).send("No routes found");
    }

    const route = response.data.routes[0];

    res.status(200).send({
      message: "Distance and time fetched successfully",
      origin: { address: normalizedOrigin, ...originCoords },
      destination: { address: normalizedDestination, ...destinationCoords },
      distance: {
        value: route.distance, // in meters
        text: `${(route.distance / 1000).toFixed(1)} km`,
      },
      duration: {
        value: route.duration, // in seconds
        text: `${Math.round(route.duration / 60) * 1.8} mins`,
      },
    });
  } catch (error) {
    console.error("GET DISTANCE TIME ERROR:", error);

    return res.status(500).send({
      message: "BE - Error fetching distance and time : map controller",
      error: error.message,
    });
  }
}

export async function getAutoCompleteSuggestions(req, res) {
  try {
    const { input } = req.body ?? {};
    const normalizedInput = typeof input === "string" ? input.trim() : "";

    if (!normalizedInput) {
      return res.status(400).send({ message: "Input is required" });
    }

    const response = await axios.get(config.AUTOCOMPLETE_API, {
      params: {
        q: normalizedInput,
        limit: 10,
        countrycode: "IN", // only India
      },
      headers: {
        "User-Agent": "RideOne/1.0",
      },
      timeout: 10000,
    });

    const places = response.data.features
      .filter((feature) => feature.properties.countrycode === "IN") // safety check
      .map((feature) => {
        const { name, city, state, country } = feature.properties;
        return [name, city, state, country].filter(Boolean).join(", ");
      })
      .filter(Boolean);

    const suggestions = [...new Set(places)].slice(0, 5); // no duplicates

    // An empty list is a normal result, not an error
    return res.status(200).send({
      message: "Suggestions fetched successfully",
      input: normalizedInput,
      suggestions,
    });
  } catch (error) {
    console.error("GET AUTOCOMPLETE SUGGESTIONS ERROR:", error.message);

    return res.status(500).send({
      message: "BE - Error fetching suggestions",
      error: error.message,
    });
  }
}
