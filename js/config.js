// ─────────────────────────────────────────────────────────────
//  Everything you might want to change lives in this one file.
// ─────────────────────────────────────────────────────────────
export const CONFIG = {
  // "Countdown to forever" counts down to this moment (the sundowner wedding, India time).
  weddingStart: '2027-01-31T16:00:00+05:30',

  // "Moments of treasure": put 3–4 portrait photos in site/assets/photos/ and list them here.
  // Until then, elegant empty arches are shown.
  // `position` is optional and nudges the crop, e.g. 'center 30%' to keep faces in frame.
  photos: [
    { src: 'assets/photos/story-1.webp', blur: 'assets/photos/story-1-blur.webp', alt: 'Preetika and Himanshu on a hill balcony at sunset' },
    { src: 'assets/photos/story-2.webp', blur: 'assets/photos/story-2-blur.webp', alt: 'Preetika and Himanshu laughing under a heart of white flowers' },
    { src: 'assets/photos/story-3.webp', blur: 'assets/photos/story-3-blur.webp', alt: 'Preetika and Himanshu, a close portrait' },
    { src: 'assets/photos/story-4.webp', blur: 'assets/photos/story-4-blur.webp', alt: 'Preetika and Himanshu in the hills' },
    { src: 'assets/photos/story-5.webp', blur: 'assets/photos/story-5-blur.webp', alt: 'Preetika and Himanshu dressed up for an evening by the sea' },
  ],

  venue: {
    name: 'Umaid Palace',
    place: 'Dausa, Rajasthan',
    // Swap in the exact Google Maps share link (Share → Copy link) when you have it.
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Umaid+Palace+Kalakho+Dausa+Rajasthan+303304',
    // Once the venue art is made (VEN1 / V-VEN), point these at it to show it in the venue card.
    image: null, // e.g. 'assets/img/ven1.webp'
    video: null, // e.g. 'assets/video/v-ven.mp4'
  },

  // Used by the "Add to calendar" buttons. Times are India time (+05:30).
  events: [
    {
      id: 'haldi-mehendi',
      title: 'Haldi & Mehendi · Preetika & Himanshu',
      start: '2027-01-30T11:00:00+05:30',
      end: '2027-01-30T15:00:00+05:30',
      location: 'Umaid Palace, Dausa, Rajasthan',
      details: 'Haldi & Mehendi, 11 AM onwards. Dress theme: yellow, lemon & golds.',
    },
    {
      id: 'engagement-cocktail',
      title: 'Engagement & Cocktail · Preetika & Himanshu',
      start: '2027-01-30T19:00:00+05:30',
      end: '2027-01-30T23:30:00+05:30',
      location: 'Umaid Palace, Dausa, Rajasthan',
      details: 'Engagement & Cocktail, 7 PM onwards.',
    },
    {
      id: 'wedding',
      title: 'The Wedding · Preetika & Himanshu',
      start: '2027-01-31T16:00:00+05:30',
      end: '2027-01-31T23:30:00+05:30',
      location: 'Umaid Palace, Dausa, Rajasthan',
      details: 'Sundowner wedding from 4 PM, followed by early pheras, then Sufi night dinner.',
    },
  ],

  rsvp: {
    // Google Sheets web-app URL (see rsvp/README.md). When set, replies and little wishes
    // are saved to your sheet and everyone's wishes float up as lanterns.
    endpoint: '',
    // Optional fallback: a family WhatsApp number in international format, digits only (e.g. '919812345678').
    // Used only when `endpoint` is empty: the guest's reply opens WhatsApp ready to send.
    whatsapp: '',
  },

  // Optional background music, e.g. 'assets/audio/music.mp3'. It starts after the diya is lit.
  music: null,
};
