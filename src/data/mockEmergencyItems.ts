import type { EmergencyGuideData } from '@/modules/emergency/emergency.types';

export const MOCK_EMERGENCY_GUIDE: EmergencyGuideData = {
  emergencyNumbers: [
    {
      id: 'fire-ambulance',
      number: '119',
      title: 'Fire or ambulance',
      description: 'Call for fires, serious injury, sudden illness, or when an ambulance is needed.',
      buttonLabel: 'Open dialer for 119',
    },
    {
      id: 'police',
      number: '110',
      title: 'Police',
      description: 'Call for crime, traffic accidents, immediate danger, or police assistance.',
      buttonLabel: 'Open dialer for 110',
    },
  ],
  bagChecklist: [
    {
      id: 'water',
      label: 'Drinking water',
      description: 'Keep enough bottled water for at least a few days if possible.',
    },
    {
      id: 'food',
      label: 'Ready-to-eat food',
      description: 'Choose shelf-stable food you can eat without cooking.',
    },
    {
      id: 'flashlight',
      label: 'Flashlight',
      description: 'Store it somewhere easy to find in the dark.',
    },
    {
      id: 'batteries',
      label: 'Spare batteries',
      description: 'Match them to your flashlight or radio.',
    },
    {
      id: 'medicine',
      label: 'Medicine and basic first aid',
      description: 'Include personal medication, bandages, and simple care items.',
    },
    {
      id: 'id-copies',
      label: 'Passport / ID copies',
      description: 'Keep copies in a waterproof pouch if possible.',
    },
    {
      id: 'cash',
      label: 'Cash and coins',
      description: 'Small bills and coins can help if card payments are unavailable.',
    },
    {
      id: 'charger',
      label: 'Portable phone charger',
      description: 'Charge it regularly so it is useful when needed.',
    },
    {
      id: 'hygiene',
      label: 'Hygiene items',
      description: 'Masks, wipes, tissues, sanitizer, and personal hygiene supplies.',
    },
  ],
  importantContacts: [
    {
      id: 'embassy',
      label: 'Embassy or consulate',
      description: 'Save your country’s nearest embassy or consulate contact details.',
      example: 'Example: Embassy emergency desk',
    },
    {
      id: 'landlord',
      label: 'Landlord or building manager',
      description: 'Useful for apartment damage, locked entrances, utilities, or building notices.',
      example: 'Example: Building management office',
    },
    {
      id: 'work-school',
      label: 'Workplace or school',
      description: 'Save the contact you should notify if transportation or safety issues affect you.',
      example: 'Example: Supervisor, teacher, or admin office',
    },
    {
      id: 'nearby-friend',
      label: 'Nearby friend',
      description: 'Choose someone local who can check in or help you understand urgent updates.',
      example: 'Example: Friend in the same city',
    },
    {
      id: 'city-ward',
      label: 'City or ward office',
      description: 'Municipal offices can share local evacuation and disaster information.',
      example: 'Example: City hall disaster prevention desk',
    },
  ],
};
