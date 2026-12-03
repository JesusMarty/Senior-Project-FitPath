
import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
  "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: {
    lat: number;
    lon: number;
  };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements: OverpassElement[];
  remark?: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  try {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
      return new Response("ok", {
        status: 200,
        headers: corsHeaders,
      });
    }

    // Only allow POST requests
    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    // Get Supabase environment variables
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !supabaseKey) {
      console.error("Missing Supabase environment variables.");
      return jsonResponse(
        { error: "Server configuration error." },
        500
      );
    }

    // Create Supabase client
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Authenticate user
    const authHeader = req.headers.get("Authorization");

    if (!authHeader) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const token = authHeader.replace(/^Bearer\s+/i, "");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Invalid session" }, 401);
    }

    // Read request body
    const body = await req.json();

    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);

    const radius = Math.min(
      Math.max(Number(body.radius) || 5000, 500),
      10000
    );

    // Validate coordinates
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return jsonResponse({ error: "Invalid coordinates" }, 400);
    }

    // Build Overpass API query
    const overpassQuery = `
      [out:json][timeout:25];
      (
        node["amenity"~"restaurant|fast_food|cafe"]
          (around:${radius},${latitude},${longitude});
        way["amenity"~"restaurant|fast_food|cafe"]
          (around:${radius},${latitude},${longitude});
        relation["amenity"~"restaurant|fast_food|cafe"]
          (around:${radius},${latitude},${longitude});
      );
      out center tags 60;
    `;


    // Request nearby places from OpenStreetMap Overpass

    // Get hosted Overpass API key
    const overpassApiKey = Deno.env.get("OVERPASS_CH_KEY");

    if (!overpassApiKey) {
      console.error("Missing OVERPASS_CH_KEY secret.");

      return jsonResponse(
        { error: "Overpass API configuration is missing." },
        500
      );
    }

    // Hosted Overpass endpoint
    const overpassUrl =
      `https://api.overpass.ch/v1/${overpassApiKey}/interpreter`;

    console.log("Sending restaurant search to hosted Overpass API.");

    // Request nearby places from OpenStreetMap
    const response = await fetch(overpassUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/json",
      },
      body: new URLSearchParams({
        data: overpassQuery,
      }),
      signal: AbortSignal.timeout(60000),
    });

    // Handle API errors
    if (!response.ok) {
      const errorDetails = await response.text();

      console.error("HOSTED OVERPASS ERROR:", {
        status: response.status,
        statusText: response.statusText,
        details: errorDetails,
      });

      return jsonResponse(
        {
          error: "Hosted Overpass API request failed.",
          upstreamStatus: response.status,
          details: errorDetails.slice(0, 1000),
        },
        502
      );
    }

    const data: OverpassResponse = await response.json();

    // Overpass can report query errors inside an HTTP 200 response
    if (data.remark) {
      console.error("OVERPASS QUERY ERROR:", data.remark);

      return jsonResponse(
        {
          error: "Overpass could not complete the restaurant query.",
          details: data.remark,
        },
        502
      );
    }



    // Convert Overpass results into FitPath restaurant objects
    const restaurants = (data.elements ?? [])
      .map((item) => {
        const tags = item.tags ?? {};

        const latitudeValue = item.lat ?? item.center?.lat;
        const longitudeValue = item.lon ?? item.center?.lon;

        if (
          !tags.name ||
          !Number.isFinite(latitudeValue) ||
          !Number.isFinite(longitudeValue)
        ) {
          return null;
        }

        return {
          placeId: `${item.type}/${item.id}`,
          name: tags.name,
          latitude: latitudeValue,
          longitude: longitudeValue,
          type: tags.amenity,
          address: [
            tags["addr:housenumber"],
            tags["addr:street"],
            tags["addr:city"],
          ]
            .filter(Boolean)
            .join(" "),
          openingHours: tags.opening_hours ?? null,
          website: tags.website ?? null,
        };
      })
      .filter((restaurant) => restaurant !== null);

    console.log(
      `Successfully retrieved ${restaurants.length} restaurants.`
    );

    return jsonResponse({ restaurants });

  } catch (error) {
    console.error("Nearby restaurants function error:", error);

    return jsonResponse(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong retrieving restaurants.",
      },
      500
    );
  }
});
