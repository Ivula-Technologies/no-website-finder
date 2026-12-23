export type Place = { label: string; lat: number; lon: number; radius: number };

/** Mid-size cities to begin with: plenty of small businesses, and quick to search. */
export const STARTER_PLACES: Place[] = [
  { label: "Chattanooga, TN", lat: 35.0457, lon: -85.3095, radius: 10 },
  { label: "Knoxville, TN", lat: 35.9604, lon: -83.921, radius: 10 },
  { label: "Birmingham, AL", lat: 33.5207, lon: -86.8024, radius: 10 },
  { label: "Mobile, AL", lat: 30.6913, lon: -88.0438, radius: 10 },
  { label: "Greenville, SC", lat: 34.8514, lon: -82.3985, radius: 10 },
  { label: "Columbia, SC", lat: 34.0008, lon: -81.0352, radius: 10 },
  { label: "Augusta, GA", lat: 33.471, lon: -81.9748, radius: 10 },
  { label: "Savannah, GA", lat: 32.079, lon: -81.0921, radius: 10 },
  { label: "Tulsa, OK", lat: 36.1554, lon: -95.9897, radius: 10 },
  { label: "Little Rock, AR", lat: 34.7465, lon: -92.2896, radius: 10 },
  { label: "Shreveport, LA", lat: 32.5135, lon: -93.7478, radius: 10 },
  { label: "Baton Rouge, LA", lat: 30.4494, lon: -91.187, radius: 10 },
  { label: "Lubbock, TX", lat: 33.5856, lon: -101.847, radius: 10 },
  { label: "Amarillo, TX", lat: 35.2073, lon: -101.8371, radius: 10 },
  { label: "Wichita, KS", lat: 37.6922, lon: -97.3375, radius: 10 },
  { label: "Des Moines, IA", lat: 41.5869, lon: -93.625, radius: 10 },
  { label: "Toledo, OH", lat: 41.6529, lon: -83.5378, radius: 10 },
  { label: "Akron, OH", lat: 41.0831, lon: -81.5185, radius: 10 },
  { label: "Fort Wayne, IN", lat: 41.08, lon: -85.1386, radius: 10 },
  { label: "Spokane, WA", lat: 47.6572, lon: -117.4235, radius: 10 },
];
