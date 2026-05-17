export type LaneColor = "red" | "blue" | "green" | "yellow";

export interface Building {
  id: string;
  name: string;
  shortName: string;
  x: number; // SVG map position
  y: number;
}

export interface Lecture {
  id: string;
  courseCode: string;
  courseName: string;
  buildingId: string;
  room: string;
  time: string;
  lane: LaneColor;
  distance: number; // km
  duration: number; // minutes
}

export interface Student {
  id: string;
  name: string;
  programme: string;
  lectures: Lecture[];
}

export const BUILDINGS: Record<string, Building> = {
  oreilly: {
    id: "oreilly",
    name: "O'Reilly Hall",
    shortName: "ORH",
    x: 70,
    y: 25,
  },
  newman: {
    id: "newman",
    name: "Newman Building",
    shortName: "NWM",
    x: 55,
    y: 55,
  },
  sutherland: {
    id: "sutherland",
    name: "Sutherland School of Law",
    shortName: "STH",
    x: 25,
    y: 35,
  },
  science: {
    id: "science",
    name: "Science Centre",
    shortName: "SCI",
    x: 40,
    y: 70,
  },
  student: {
    id: "student",
    name: "Student Centre",
    shortName: "STC",
    x: 50,
    y: 40,
  },
};

export const CURRENT_LOCATION = { x: 50, y: 90, name: "Transport Hub" };

export const LANE_COLORS: Record<LaneColor, string> = {
  red: "hsl(0, 85%, 55%)",
  blue: "hsl(210, 100%, 55%)",
  green: "hsl(145, 80%, 45%)",
  yellow: "hsl(45, 100%, 55%)",
};

export const STUDENTS: Record<string, Student> = {
  "12345678": {
    id: "12345678",
    name: "Aoife Murphy",
    programme: "BSc Computer Science",
    lectures: [
      {
        id: "l1",
        courseCode: "COMP10110",
        courseName: "Intro to Programming",
        buildingId: "science",
        room: "B1.06",
        time: "09:00",
        lane: "blue",
        distance: 0.6,
        duration: 4,
      },
      {
        id: "l2",
        courseCode: "COMP20010",
        courseName: "Algorithms",
        buildingId: "oreilly",
        room: "C7",
        time: "11:00",
        lane: "red",
        distance: 0.9,
        duration: 6,
      },
      {
        id: "l3",
        courseCode: "MATH10030",
        courseName: "Calculus",
        buildingId: "newman",
        room: "G23",
        time: "14:00",
        lane: "green",
        distance: 0.4,
        duration: 3,
      },
    ],
  },
  "23456789": {
    id: "23456789",
    name: "Cian O'Brien",
    programme: "BA History & Politics",
    lectures: [
      {
        id: "l4",
        courseCode: "HIST20040",
        courseName: "Modern Ireland",
        buildingId: "newman",
        room: "K120",
        time: "10:00",
        lane: "green",
        distance: 0.4,
        duration: 3,
      },
      {
        id: "l5",
        courseCode: "POL10010",
        courseName: "Intro to Politics",
        buildingId: "sutherland",
        room: "A2.01",
        time: "13:00",
        lane: "yellow",
        distance: 0.7,
        duration: 5,
      },
    ],
  },
  "34567890": {
    id: "34567890",
    name: "Saoirse Kelly",
    programme: "BSc Physics",
    lectures: [
      {
        id: "l6",
        courseCode: "PHYC10080",
        courseName: "Foundations of Physics",
        buildingId: "science",
        room: "D1.12",
        time: "09:00",
        lane: "blue",
        distance: 0.6,
        duration: 4,
      },
      {
        id: "l7",
        courseCode: "MATH20130",
        courseName: "Linear Algebra",
        buildingId: "oreilly",
        room: "B2",
        time: "12:00",
        lane: "red",
        distance: 0.9,
        duration: 6,
      },
      {
        id: "l8",
        courseCode: "PHYC20040",
        courseName: "Quantum Mechanics",
        buildingId: "science",
        room: "E0.15",
        time: "15:00",
        lane: "blue",
        distance: 0.6,
        duration: 4,
      },
    ],
  },
  "45678901": {
    id: "45678901",
    name: "Oisín Walsh",
    programme: "BComm",
    lectures: [
      {
        id: "l9",
        courseCode: "FIN20100",
        courseName: "Corporate Finance",
        buildingId: "student",
        room: "L2.01",
        time: "10:00",
        lane: "green",
        distance: 0.3,
        duration: 2,
      },
      {
        id: "l10",
        courseCode: "MIS20020",
        courseName: "Business Analytics",
        buildingId: "newman",
        room: "H210",
        time: "14:00",
        lane: "yellow",
        distance: 0.5,
        duration: 3,
      },
    ],
  },
  "56789012": {
    id: "56789012",
    name: "Niamh Byrne",
    programme: "BSc Biomedical Science",
    lectures: [
      {
        id: "l11",
        courseCode: "BIOL10110",
        courseName: "Cell Biology",
        buildingId: "science",
        room: "C2.08",
        time: "09:00",
        lane: "blue",
        distance: 0.6,
        duration: 4,
      },
      {
        id: "l12",
        courseCode: "CHEM10060",
        courseName: "Organic Chemistry",
        buildingId: "science",
        room: "A1.01",
        time: "11:00",
        lane: "blue",
        distance: 0.6,
        duration: 4,
      },
      {
        id: "l13",
        courseCode: "ANAT20010",
        courseName: "Human Anatomy",
        buildingId: "sutherland",
        room: "B3.05",
        time: "14:00",
        lane: "yellow",
        distance: 0.7,
        duration: 5,
      },
    ],
  },
};

export function getStudent(id: string): Student | null {
  return STUDENTS[id] || null;
}

export function isValidStudentId(id: string): boolean {
  return /^\d{8}$/.test(id);
}
