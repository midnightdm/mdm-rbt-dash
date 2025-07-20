# Responsive Design Implementation

## Overview
The Maps page has been updated with responsive design to ensure proper scaling and usability across desktop, tablet, and mobile devices.

## Key Features

### 1. Flexible Tile Sizing
- **Desktop**: 18rem wide tiles with full-size text and images
- **Tablet**: 10rem wide tiles with scaled-down content
- **Mobile**: 8rem wide tiles with minimal content sizes
- **Auto-scaling**: Uses `clamp()` CSS functions for smooth scaling between breakpoints

### 2. 50/50 Layout
- Map and vessel tiles share equal screen space (50% each)
- Edge-to-edge layout with no side borders
- Tiles wrap to multiple rows as needed

### 3. Responsive Text Scaling
All text elements scale smoothly using `clamp()` functions:
- **Map labels**: Scale from 0.5rem to 0.9rem based on viewport
- **Direction images**: Scale from 1.2rem to 2.5rem height
- **Speed text**: Scale from 0.6rem to 1rem
- **Location text**: Scale from 0.7rem to 1.1rem
- **Data tables**: Scale from 0.6rem to 1rem

### 4. Data Table Layout
- Uses flexbox for proper label/value alignment
- Text overflow handled with ellipsis
- No bullets or excessive spacing
- Right-aligned values with left-aligned labels

### 5. Touch-Friendly Design
- Supports pinch-to-zoom on tablets and phones
- Touch-friendly target sizes
- Smooth scrolling for tile containers

## CSS Breakpoints

```css
/* Desktop (default) */
.vessel-card { flex: 0 0 18rem; }

/* Tablet */
@media screen and (max-width: 1024px) {
    .vessel-card { flex: 0 0 10rem; }
}

/* Mobile */
@media screen and (max-width: 768px) {
    .vessel-card { flex: 0 0 8rem; }
}
```

## Key CSS Features

### Responsive Font Sizing
```css
.vessel-card h4.map-label {
    font-size: clamp(0.5rem, 1.5vw, 0.9rem);
}
```

### Flexbox Data Tables
```css
.vessel-card .dataPoint {
    display: flex !important;
    justify-content: space-between !important;
    align-items: center !important;
}
```

### Overflow Control
```css
.vessel-card .td {
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    white-space: nowrap !important;
}
```

## Browser Compatibility
- Modern browsers with CSS Grid and Flexbox support
- Mobile Safari and Chrome
- Desktop Chrome, Firefox, Safari, Edge

## Testing Recommendations
1. Test on actual devices when possible
2. Use browser dev tools to simulate different screen sizes
3. Test pinch-zoom functionality on touch devices
4. Verify text remains readable at all sizes
5. Check for horizontal scrolling issues

## Files Modified
- `src/css/app.css` - General layout and navigation responsive styles
- `src/css/map.css` - Maps view specific responsive styles and breakpoints  
- `src/app/modules/maps.js` - List View functionality
- `src/shared/map-markers.json` - Unified marker configuration

## CSS Architecture

### Separation of Concerns
- **app.css**: Global styles for navigation, layout, and general UI components used across all views
- **map.css**: Styles specific to the Maps view including vessel tiles, data tables, and map controls
- **Future files**: `history.css`, `activity.css`, `waypoints.css`, `other.css` for view-specific styles

### Responsive Implementation
The responsive design is implemented primarily in `map.css` with the following structure:

```css
/* Base styles for desktop */
.vessel-card { flex: 0 0 18rem; }

/* Tablet styles */
@media screen and (max-width: 1024px) {
    .vessel-card { flex: 0 0 10rem; }
    /* Scale down all tile elements proportionally */
}

/* Mobile styles */  
@media screen and (max-width: 768px) {
    .vessel-card { flex: 0 0 8rem; }
    /* Further scale down for mobile devices */
}
```

## Future Enhancements
- Add landscape/portrait orientation handling
- Implement CSS custom properties for easier theming
- Add high-DPI display optimizations
- Consider CSS Container Queries for component-level responsiveness
