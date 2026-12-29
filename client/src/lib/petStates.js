// Member 3's rules decide which state applies. This file only says how it looks.
export const PET_STATES = {
  healthy: { label: 'Healthy', icon: '🌿', alt: 'Your tiger looks healthy and calm', meaning: 'Doing fine. Keep up the steady care.' },
  happy: { label: 'Happy', icon: '✨', alt: 'Your tiger looks happy and is bouncing', meaning: 'Fed, clean and having fun.' },
  hungry: { label: 'Hungry', icon: '🍚', alt: 'Your tiger looks hungry and is holding its tummy', meaning: 'Needs food from the shop.' },
  dirty: { label: 'Dirty', icon: '🫧', alt: 'Your tiger looks dirty and is covered in mud', meaning: 'Needs soap from the shop.' },
  sick: { label: 'Sick', icon: '🌡️', alt: 'Your tiger looks sick and has a thermometer', meaning: 'Food and soap every week help it recover.' },
};
