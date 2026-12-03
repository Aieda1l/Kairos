export type FrontendRoute={
  path:string;
  heading:string;
};

export const publicRoutes=[
  {path:"/",heading:"See what’s due. Across your courses."},
  {path:"/sign-in",heading:"Sign in to Kairos"},
  {path:"/privacy",heading:"Privacy"},
  {path:"/terms",heading:"Terms"},
  {path:"/support",heading:"Support"},
  {path:"/security",heading:"Security"},
] as const satisfies readonly FrontendRoute[];

export const accountRoutes=[
  {path:"/upcoming",heading:"Upcoming"},
  {path:"/calendar",heading:"Calendar"},
  {path:"/assignments",heading:"All Assignments"},
  {path:"/sources",heading:"Sources"},
  {path:"/settings",heading:"Settings"},
  {path:"/onboarding",heading:"Setup complete"},
] as const satisfies readonly FrontendRoute[];

export const guestRoutes=[
  {path:"/guest",heading:"Upcoming"},
  {path:"/guest/upcoming",heading:"Upcoming"},
  {path:"/guest/calendar",heading:"Calendar"},
  {path:"/guest/assignments",heading:"Assignments"},
  {path:"/guest/sources",heading:"Connect your coursework"},
  {path:"/guest/settings",heading:"Settings"},
] as const satisfies readonly FrontendRoute[];
