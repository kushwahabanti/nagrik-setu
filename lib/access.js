// Single source of truth for who may see which complaint.
export function complaintScope(user) {
  if (user.role === "admin") return {};
  if (user.role === "officer") return user.departmentId ? { departmentId: user.departmentId } : { _id: null };
  return { citizenId: user.id };
}
export function canAccess(user, c) {
  if (user.role === "admin") return true;
  if (user.role === "officer") return !!user.departmentId && String(c.departmentId?._id ?? c.departmentId) === user.departmentId;
  return String(c.citizenId?._id ?? c.citizenId) === user.id;
}
