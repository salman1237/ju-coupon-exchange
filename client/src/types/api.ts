export type Gender = "male" | "female";

export type Hall = {
  id: string;
  nameEn: string;
  nameBn: string | null;
  gender: Gender;
};

export type Department = {
  id: string;
  nameEn: string;
  nameBn: string | null;
};

export type PublicEvent = {
  id: string;
  name: string;
  description: string | null;
  feastDate: string | null;
};

export type Entry = {
  id: string;
  eventId: string;
  name: string;
  phone: string;
  batch: string;
  note: string | null;
  anyHall: boolean;
  status: "open" | "sold" | "hidden";
  createdAt: string;
  updatedAt: string;
  department: Department;
  hasHall: Hall;
  wantedHalls: Hall[];
  isPerfectMatch?: boolean;
};

export type CreateEntryResponse = Entry & { manageToken: string };
