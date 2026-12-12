export type UserRole = "editor" | "artist";

export type User = {
  id: string;
  name: string;
  role: UserRole;
  created_at: string;
};

export type ShootDay = {
  id: string;
  date: string;
  notes: string | null;
  created_at: string;
};

export type Scene = {
  id: string;
  shoot_day_id: string;
  scene_number: string;
  title: string;
  location: string | null;
  start_time: string;
  end_time: string;
  cast_names: string[];
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type SceneCastMember = {
  id: string;
  scene_id: string;
  cast_name: string | null;
  character_name: string;
  call_time: string | null;
  position: number;
  created_at: string;
};

export interface Database {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: { id?: string; name: string; role: UserRole };
        Update: { name?: string; role?: UserRole };
        Relationships: [];
      };
      shoot_days: {
        Row: ShootDay;
        Insert: { id?: string; date: string; notes?: string | null };
        Update: { date?: string; notes?: string | null };
        Relationships: [];
      };
      scenes: {
        Row: Scene;
        Insert: {
          id?: string;
          shoot_day_id: string;
          scene_number: string;
          title: string;
          location?: string | null;
          start_time: string;
          end_time: string;
          cast_names?: string[];
          description?: string | null;
        };
        Update: {
          shoot_day_id?: string;
          scene_number?: string;
          title?: string;
          location?: string | null;
          start_time?: string;
          end_time?: string;
          cast_names?: string[];
          description?: string | null;
        };
        Relationships: [];
      };
      scene_cast_members: {
        Row: SceneCastMember;
        Insert: {
          id?: string;
          scene_id: string;
          cast_name: string | null;
          character_name?: string;
          call_time?: string | null;
          position?: number;
        };
        Update: {
          cast_name?: string | null;
          character_name?: string;
          call_time?: string | null;
          position?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_scene_with_cast: {
        Args: {
          p_shoot_day_id: string;
          p_scene_number: string;
          p_title: string;
          p_location: string | null;
          p_start_time: string;
          p_end_time: string;
          p_description: string | null;
          p_cast_entries: unknown;
        };
        Returns: string;
      };
      update_scene_with_cast: {
        Args: {
          p_scene_id: string;
          p_shoot_day_id: string;
          p_scene_number: string;
          p_title: string;
          p_location: string | null;
          p_start_time: string;
          p_end_time: string;
          p_description: string | null;
          p_cast_entries: unknown;
        };
        Returns: string | null;
      };
      create_scenes_with_cast: {
        Args: { p_scenes: unknown };
        Returns: string[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
