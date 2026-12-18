export type Point = {
  x: number;
  y: number;
};

export type TargetGeometry =
  | {
      type: "circle";
      cx: number;
      cy: number;
      r: number;
    }
  | {
      type: "polygon";
      points: Point[];
    }
  | {
      type: "polyline";
      points: Point[];
    };

export type QuestionType = "click" | "draw";

export interface Session {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface Team {
  id: string;
  name: string;
  assigned_set: 1 | 2;
  created_at: string;
}

export interface Question {
  id: string;
  set_number: 1 | 2;
  title: string;
  question_type: QuestionType;
  marks: number;
  target_geometry: TargetGeometry;
  tolerance: number;
  created_at: string;
}

export interface TeamAttempt {
  id: string;
  session_id: string;
  team_id: string;
  status: "in_progress" | "completed";
  total_score: number;
  started_at: string;
  completed_at: string | null;
}

export type UserInput =
  | {
      x: number;
      y: number;
    }
  | {
      points: Point[];
    };

export interface QuizResponse {
  id: string;
  attempt_id: string;
  question_id: string;
  user_input: UserInput | null;
  is_correct: boolean;
  awarded_marks: number;
  is_skipped: boolean;
  answered_at: string;
}
