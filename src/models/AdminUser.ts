import { model, models, Schema, type HydratedDocument, type Model } from "mongoose";

export const ADMIN_ROLES = ["ADMIN", "DEMO_ADMIN"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export interface IAdminUser {
  name: string;
  email: string;
  passwordHash: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type AdminUserDocument = HydratedDocument<IAdminUser>;

const adminUserSchema = new Schema<IAdminUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ADMIN_ROLES,
      required: true,
      default: "ADMIN",
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

export const AdminUser: Model<IAdminUser> =
  (models.AdminUser as Model<IAdminUser>) || model<IAdminUser>("AdminUser", adminUserSchema);
