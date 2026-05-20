export async function getInsights(data) {
  const res = await fetch(
    "https://us-central1-eyetract.cloudfunctions.net/generateInsights",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    }
  );

  if (!res.ok) {
    throw new Error("Failed to fetch AI insights");
  }

  return await res.json();
}