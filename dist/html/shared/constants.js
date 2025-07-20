// shared-constants.js (copy to each project)

// River mile markers - single source of truth
export const RIVER_MILE_MARKERS = {
  'lock-27': 647.9,
  'arsenal-bridge': 483.0,
  'clinton-bridge': 518.0,
  'dubuque': 579.9,
  'keokuk': 364.2,
  'hannibal': 309.0
};

// Site configurations
export const SITE_CONFIGS = {
  'clinton': {
    rangeUpper: 525,
    rangeLower: 510,
    center: { lat: 41.7965, lng: -90.2042 },
    zoom: 13,
    displayName: 'Clinton River Traffic'
  },
  'qc': {
    rangeUpper: 490,
    rangeLower: 475,
    center: { lat: 41.5244, lng: -90.4997 },
    zoom: 15,
    displayName: 'Quad Cities River Traffic'
  },
  'dubuque': {
    rangeUpper: 585,
    rangeLower: 570,
    center: { lat: 42.5008, lng: -90.6648 },
    zoom: 13,
    displayName: 'Dubuque River Traffic'
  }
};

// Camera configurations
export const CAMERA_CONFIGS = {
  'clinton-cam1': {
    lat: 41.7965,
    lng: -90.2042,
    range: 2.0, // miles
    priority: 1
  },
  'qc-cam1': {
    lat: 41.5244,
    lng: -90.4997,
    range: 1.5,
    priority: 1
  }
};

// Vessel type classifications
export const VESSEL_TYPES = {
  'passenger': ['passenger', 'cruise', 'ferry'],
  'commercial': ['cargo', 'tanker', 'bulk'],
  'recreation': ['pleasure', 'sailing', 'motor'],
  'utility': ['tug', 'pilot', 'service']
};

// API endpoints (adjust per project)
export const API_ENDPOINTS = {
  vessels: '/api/vessels',
  sites: '/api/sites', 
  cameras: '/api/cameras',
  waypoints: '/api/waypoints'
};