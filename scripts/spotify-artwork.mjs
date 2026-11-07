// Use Spotify's reachable Fastly CDN for the same image ID. Keep source files intact.
export function preferredArtwork(url) {
  if (typeof url !== 'string') return '';
  const image = url.match(/^https:\/\/i\.scdn\.co\/image\/([a-zA-Z0-9]+)$/);
  return image ? `https://image-cdn-fa.spotifycdn.com/image/${image[1]}` : url;
}

export function withPreferredArtwork(payload) {
  const output = { ...payload };
  for (const collection of ['tracks', 'artists', 'albums']) {
    output[collection] = Object.fromEntries(Object.entries(payload[collection]).map(([id, item]) => [id, { ...item, coverUrl: preferredArtwork(item.coverUrl) }]));
  }
  return output;
}
