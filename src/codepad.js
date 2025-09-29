//This is a scratch pad work area for testing code snippets or ideas. It is not part of the application.




const siteConfig = await fetch('/site-config.json').then(res => res.json());
const passagePoint = siteConfig.sitePassagePoint; // e.g. 'm440', 'm497', 'delta'

// Helper to fetch and merge two months
async function fetchRecentPassages() {
  const urls = [
    'https://mongorest.riverboattracker.com/passagelogs/month/202508',
    'https://mongorest.riverboattracker.com/passagelogs/month/202509'
  ];
  const responses = await Promise.all(urls.map(url => fetch(url).then(res => res.json())));
  return Object.assign({}, ...responses); // merged month objects
}

// Extract relevant passages
function extractPassages(data, point) {
  const now = new Date();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const results = [];

  for (const day in data) {
    for (const mmsi in data[day]) {
      const vessel = data[day][mmsi];
      const events = vessel.passageEvents || {};
      const matchKey = Object.keys(events).find(k => k.startsWith(point));
      if (matchKey) {
        const timestamp = events[matchKey] * 1000;
        const date = new Date(timestamp);
        if (date >= sevenDaysAgo && date <= now) {
          results.push({
            vesselName: vessel.vesselName,
            direction: vessel.passageDirection,
            time: date
          });
        }
      }
    }
  }

  return results.sort((a, b) => b.time - a.time); // newest first
}

// Format for display
function renderPassages(passages) {
  const container = document.getElementById('activity-list');
  container.innerHTML = `<h3>Records of vessels passing Clinton Rivercam for the last 7 days</h3>`;
  const list = document.createElement('ul');

  passages.forEach(({ vesselName, direction, time }) => {
    const formatted = time.toLocaleString('en-US', {
      weekday: 'long', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true
    });
    const item = document.createElement('li');
    item.textContent = `${formatted} – ${vesselName} – ${direction.charAt(0).toUpperCase() + direction.slice(1)}`;
    list.appendChild(item);
  });

  container.appendChild(list);

  // Add links
  const links = document.createElement('p');
  links.innerHTML = `View passages for all of <a href="/activity?month=202509">September</a> or pick another <a href="/activity">month</a>.`;
  container.appendChild(links);
}

// Main
(async () => {
  const rawData = await fetchRecentPassages();
  const passages = extractPassages(rawData, passagePoint);
  renderPassages(passages);
})();