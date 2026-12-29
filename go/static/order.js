const statusText = document.getElementById("order-status");

async function refresh() {
  const response = await fetch(statusText.dataset.url);
  if (response.ok) statusText.textContent = await response.text();
  schedule();
}

function schedule() {
  if (statusText.textContent === "Processing") setTimeout(refresh, 1000);
}

schedule();
