import React from 'react';
import HoverTooltip from './HoverTooltip.jsx';

export default function AlbumTooltip({ album, ...props }) {
  return <HoverTooltip {...props}>
    <strong>{album.name}</strong><span>{album.artistName}</span><small>{new Intl.NumberFormat('en-GB').format(album.plays)} plays · {Math.round(album.minutes)} est. min.</small>
  </HoverTooltip>;
}
