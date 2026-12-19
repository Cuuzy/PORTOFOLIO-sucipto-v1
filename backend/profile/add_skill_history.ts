import { api, APIError } from "encore.dev/api";
import { profileDB } from "./db";

export interface AddSkillHistoryRequest {
  id: number;
  percentage: number;
  date: string;
  note?: string;
}

export interface AddSkillHistoryResponse {
  success: boolean;
}

export const addSkillHistory = api<AddSkillHistoryRequest, AddSkillHistoryResponse>(
  { expose: true, auth: true, method: "POST", path: "/admin/skills/:id/history" },
  async (req) => {
    const skill = await profileDB.queryRow`SELECT id FROM skills WHERE id = ${req.id}`;
    if (!skill) {
      throw APIError.notFound("Skill not found");
    }

    if (req.percentage < 0 || req.percentage > 100) {
      throw APIError.invalidArgument("Percentage must be between 0 and 100");
    }

    await profileDB.exec`
      INSERT INTO skill_history (skill_id, percentage, recorded_at, note)
      VALUES (${req.id}, ${req.percentage}, ${req.date}::DATE, ${req.note ?? null})
    `;

    return { success: true };
  }
);
