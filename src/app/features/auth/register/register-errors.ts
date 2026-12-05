/**
 * Reads the server's registration failure ("Registration failed: Username 'x' is already
 * taken., Email 'y' is already taken.") and says which field it is about.
 */
export function registerConflicts(message: string): { username: boolean; email: boolean } {
  const text = message.toLowerCase();
  return {
    username: /user ?name[^,]*(is already taken|already exists)/.test(text),
    email: /email[^,]*(is already taken|already exists)/.test(text),
  };
}
