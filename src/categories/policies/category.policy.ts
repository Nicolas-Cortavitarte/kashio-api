import { Policy } from "@nestjs/authorization";
import { AuthenticatedUserProfile } from "../../auth/auth.types";
import { UserRole } from "@prisma/client";

@Policy()
export class CategoryPolicy {
    create(user: AuthenticatedUserProfile | null): boolean {
        return user?.role === UserRole.ADMIN;
    }
    update(user: AuthenticatedUserProfile | null): boolean {
        return user?.role === UserRole.ADMIN;
    }
    delete(user: AuthenticatedUserProfile | null): boolean {
        return user?.role === UserRole.ADMIN;
    }
}