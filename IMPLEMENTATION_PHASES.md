# Production Scheduling App: Implementation Phases

This plan turns the production scheduling app proposal into a sequence of deliverable phases. Keep the React application in `frontend/` and backend code in `backend/`. The Supabase client belongs in the backend, at `backend/src/lib/supabase.ts`; frontend code should use backend services rather than importing the client directly.

## Project structure

```text
callsheet/
├── backend/
│   ├── src/
│   │   ├── lib/
│   │   │   └── supabase.ts       # Supabase client and backend configuration
│   │   ├── services/             # Database operations by entity
│   │   └── types/                # Database and domain types
│   └── .env.example              # Backend environment variable names only
└── frontend/
    ├── src/
    │   ├── components/           # Shared UI components and dialogs
    │   ├── features/              # Schedule, scenes, and user-entry UI
    │   ├── lib/                   # Frontend-only helpers; no Supabase client
    │   ├── services/              # Calls/adapters to backend services as appropriate
    │   └── types/                 # UI-specific types, if needed
    └── .env.example              # Frontend-safe configuration only
```

Keep database access in `backend/src/services/` (for example, `users.ts`, `shootDays.ts`, and `scenes.ts`). Frontend components and hooks should consume those service operations through the app's backend integration; they must not create a second Supabase client. Do not put service-role credentials in frontend configuration. If the app is later split into independently deployed applications, expose the backend operations through an API and have `frontend/` call that API.

## Phase 1: Project foundation

**Goal:** Set up separate frontend and backend areas and their shared data foundation.

- Create `frontend/` as a React + TypeScript project with Vite.
- Create `backend/` for Supabase configuration, database services, and shared domain types.
- Add Tailwind CSS, Lucide React, and date-fns to `frontend/`; add the Supabase client dependency to `backend/`.
- Create a Supabase project and initialize its client in `backend/src/lib/supabase.ts`.
- Create the `users`, `shoot_days`, and `scenes` tables with the planned fields and relationships.
- Define types in `backend/src/types/` and keep database access in entity-specific services under `backend/src/services/`.
- Configure environment variables separately for each app; expose only browser-safe values to `frontend/` and# Production Scheduling App: Implementation Phases

This plan turns the production scheduling app proposal into a sequence of deliverable phases. Keep the React application in `frontend/` and backend code in `backend/`. The Supabase client belongs in the backend, at `backend/src/lib/supabase.ts`; frontend code should use backend services rather than importing the client directly.

## Project structure

```text
callsheet/
├── backend/
│   ├── src/
│   │   ├── lib/
│   │   │   └── supabase.ts       # Supabase client and backend configuration
│   │   ├── services/             # Database operations by entity
│   │   └── types/                # Database and domain types
│   └── .env.example              # Backend environment variable names only
└── frontend/
    ├── src/
    │   ├── components/           # Shared UI components and dialogs
    │   ├── features/              # Schedule, scenes, and user-entry UI
    │   ├── lib/                   # Frontend-only helpers; no Supabase client
    │   ├── services/              # Calls/adapters to backend services as appropriate
    │   └── types/                 # UI-specific types, if needed
    └── .env.example              # Frontend-safe configuration only
```

Keep database access in `backend/src/services/` (for example, `users.ts`, `shootDays.ts`, and `scenes.ts`). Frontend components and hooks should consume those service operations through the app's backend integration; they must not create a second Supabase client. Do not put service-role credentials in frontend configuration. If the app is later split into independently deployed applications, expose the backend operations through an API and have `frontend/` call that API.

## Phase 1: Project foundation

**Goal:** Set up separate frontend and backend areas and their shared data foundation.

- Create `frontend/` as a React + TypeScript project with Vite.
- Create `backend/` for Supabase configuration, database services, and shared domain types.
- Add Tailwind CSS, Lucide React, and date-fns to `frontend/`; add the Supabase client dependency to `backend/`.
- Create a Supabase project and initialize its client in `backend/src/lib/supabase.ts`.
- Create the `users`, `shoot_days`, and `scenes` tables with the planned fields and relationships.
- Define types in `backend/src/types/` and keep database access in entity-specific services under `backend/src/services/`.
- Configure environment variables separately for each app; expose only browser-safe values to `frontend/` and keep any privileged credentials backend-only.
- Store database times as PostgreSQL `TIME` values.

**Deliverable:** The app runs locally and can connect to the planned Supabase schema.

## Phase 2: User entry and persistence

**Goal:** Let a user identify themselves and return to the app without repeating setup.

- Build the opening user dialog with name and Editor/Artist role selection.
- Look up an existing user or create a user record through the backend user service.
- Persist the selected identity locally for subsequent visits.
- Restore the saved user after a page refresh and route them to the schedule.
- Treat the selected role as prototype UI behavior only; it is not secure authorization without Supabase Auth and trusted role assignment.

**Deliverable:** Users can enter the app as an Editor or Artist and retain that selection across refreshes.

## Phase 3: Schedule browsing

**Goal:** Show a selected day's production schedule to both roles.

- Build the shared schedule page and horizontally scrolling date carousel.
- Load the selected date's shoot day and scenes through backend service functions.
- Sort scenes by start time and display them as vertical timeline cards.
- Add expand/collapse behavior to reveal scene descriptions.
- Show an empty state when a date has no scenes.
- Allow Editors to create shoot-day details for a date before any scenes exist.

**Deliverable:** Both roles can view today's schedule, browse other dates, and see empty dates clearly.

## Phase 4: Scene editing for Editors

**Goal:** Complete the Editor's scene management workflow.

- Add a reusable scene dialog for creating and editing scenes.
- Include scene number, title, start/end times, cast names, and description.
- Validate required fields and ensure the end time follows the start time.
- Check for time overlaps on the selected shoot day; permit scenes that meet exactly at an endpoint and exclude the current scene during edits.
- Save creates and updates through the backend scene service.
- Add a delete confirmation dialog and refresh the visible schedule after deletion.
- Show edit and delete actions only to Editors.

**Deliverable:** Editors can add, edit, and delete scenes with clear validation and conflict feedback.

## Phase 5: Artist view

**Goal:** Make the schedule useful as a read-only view for cast members.

- Keep scene management controls hidden for Artists.
- Compare the selected user's name with each scene's cast names.
- Highlight scenes that include the Artist and keep other scenes visually neutral.
- Preserve date selection and scene expand/collapse behavior.

**Deliverable:** Artists can browse schedules and quickly identify their scenes without editing data.

## Phase 6: Calendar, responsive design, and reliability

**Goal:** Make the complete workflow comfortable on mobile and handle common failures.

- Add a calendar picker for direct date selection.
- Refine responsive styling, especially the date selector and timeline cards on phones.
- Handle invalid form submissions, missing shoot days, deleted scenes, and network errors with useful feedback.
- Confirm that schedule changes appear immediately after successful mutations.
- Review loading and empty states across the main flows.

**Deliverable:** A polished, responsive app that communicates its state and errors clearly.

## Phase 7: Release

**Goal:** Publish the working prototype.

- Configure production environment variables for the backend Supabase client and the frontend separately in Vercel. Keep privileged Supabase credentials out of frontend variables.
- Deploy the app and verify the user entry, date browsing, Editor scene management, and Artist highlighting flows in the deployed version.
- Document the prototype's role-selection security limitation and any setup steps needed to run it.

**Deliverable:** The app is deployed and its primary end-to-end flow is verified.

## Suggested scope boundaries

Leave real-time notifications, chat, multiple production companies, analytics, file uploads, advanced cast management, and complex permissions for future work. If secure Editor-only access becomes a requirement, add Supabase Auth and enforce permissions through trusted policies; hiding controls in the UI is not sufficient.

## Completion checklist

- [ ] Select a user and restore that identity after refresh.
- [ ] View today's schedule and browse another date.
- [ ] Create a shoot day without adding scenes immediately.
- [ ] As Editor, add, edit, and delete scenes.
- [ ] Reject overlapping scenes while allowing adjacent time ranges.
- [ ] As Artist, view schedules and see scenes with their name highlighted.
- [ ] Use the app comfortably on a phone and receive clear error feedback.
- [ ] Deploy to Vercel and verify the core flow in production.
C keep any privileged credentials backend-only.
- Store database times as PostgreSQL `TIME` values.

**Deliverable:** The app runs locally and can connect to the planned Supabase schema.

## Phase 2: User entry and persistence

**Goal:** Let a user identify themselves and return to the app without repeating setup.

- Build the opening user dialog with name and Editor/Artist role selection.
- Look up an existing user or create a user record through the backend user service.
- Persist the selected identity locally for subsequent visits.
- Restore the saved user after a page refresh and route them to the schedule.
- Treat the selected role as prototype UI behavior only; it is not secure authorization without Supabase Auth and trusted role assignment.

**Deliverable:** Users can enter the app as an Editor or Artist and retain that selection across refreshes.

## Phase 3: Schedule browsing

**Goal:** Show a selected day's production schedule to both roles.

- Build the shared schedule page and horizontally scrolling date carousel.
- Load the selected date's shoot day and scenes through backend service functions.
- Sort scenes by start time and display them as vertical timeline cards.
- Add expand/collapse behavior to reveal scene descriptions.
- Show an empty state when a date has no scenes.
- Allow Editors to create shoot-day details for a date before any scenes exist.

**Deliverable:** Both roles can view today's schedule, browse other dates, and see empty dates clearly.

## Phase 4: Scene editing for Editors

**Goal:** Complete the Editor's scene management workflow.

- Add a reusable scene dialog for creating and editing scenes.
- Include scene number, title, start/end times, cast names, and description.
- Validate required fields and ensure the end time follows the start time.
- Check for time overlaps on the selected shoot day; permit scenes that meet exactly at an endpoint and exclude the current scene during edits.
- Save creates and updates through the backend scene service.
- Add a delete confirmation dialog and refresh the visible schedule after deletion.
- Show edit and delete actions only to Editors.

**Deliverable:** Editors can add, edit, and delete scenes with clear validation and conflict feedback.

## Phase 5: Artist view

**Goal:** Make the schedule useful as a read-only view for cast members.

- Keep scene management controls hidden for Artists.
- Compare the selected user's name with each scene's cast names.
- Highlight scenes that include the Artist and keep other scenes visually neutral.
- Preserve date selection and scene expand/collapse behavior.

**Deliverable:** Artists can browse schedules and quickly identify their scenes without editing data.

## Phase 6: Calendar, responsive design, and reliability

**Goal:** Make the complete workflow comfortable on mobile and handle common failures.

- Add a calendar picker for direct date selection.
- Refine responsive styling, especially the date selector and timeline cards on phones.
- Handle invalid form submissions, missing shoot days, deleted scenes, and network errors with useful feedback.
- Confirm that schedule changes appear immediately after successful mutations.
- Review loading and empty states across the main flows.

**Deliverable:** A polished, responsive app that communicates its state and errors clearly.

## Phase 7: Release

**Goal:** Publish the working prototype.

- Configure production environment variables for the backend Supabase client and the frontend separately in Vercel. Keep privileged Supabase credentials out of frontend variables.
- Deploy the app and verify the user entry, date browsing, Editor scene management, and Artist highlighting flows in the deployed version.
- Document the prototype's role-selection security limitation and any setup steps needed to run it.

**Deliverable:** The app is deployed and its primary end-to-end flow is verified.

## Suggested scope boundaries

Leave real-time notifications, chat, multiple production companies, analytics, file uploads, advanced cast management, and complex permissions for future work. If secure Editor-only access becomes a requirement, add Supabase Auth and enforce permissions through trusted policies; hiding controls in the UI is not sufficient.

## Completion checklist

- [ ] Select a user and restore that identity after refresh.
- [ ] View today's schedule and browse another date.
- [ ] Create a shoot day without adding scenes immediately.
- [ ] As Editor, add, edit, and delete scenes.
- [ ] Reject overlapping scenes while allowing adjacent time ranges.
- [ ] As Artist, view schedules and see scenes with their name highlighted.
- [ ] Use the app comfortably on a phone and receive clear error feedback.
- [ ] Deploy to Vercel and verify the core flow in production.
