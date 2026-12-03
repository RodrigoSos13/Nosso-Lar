export type ActionState = {
  message?: string;
  errors?: Record<string, string[] | undefined>;
  success?: boolean;
  values?: Record<string, string | boolean>;
  destination?: string;
  propertyId?: string;
};
