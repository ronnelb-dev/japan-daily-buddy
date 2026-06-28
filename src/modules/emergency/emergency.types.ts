export type EmergencyNumber = {
  id: string;
  number: string;
  title: string;
  description: string;
  buttonLabel: string;
};

export type EmergencyChecklistItem = {
  id: string;
  label: string;
  description?: string;
};

export type ImportantContact = {
  id: string;
  label: string;
  description: string;
  example?: string;
};

export type EmergencyGuideData = {
  emergencyNumbers: EmergencyNumber[];
  bagChecklist: EmergencyChecklistItem[];
  importantContacts: ImportantContact[];
};
