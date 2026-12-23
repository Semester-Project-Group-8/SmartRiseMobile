export type ApiDesk = {
  id: string;
  externalDeskId: string;
  minor: number;
  preferredHeight: number;
  secondHeight: number;
  companyHeight: number;
  employeeId: string | null;
  departmentId: string | null;
};

export type ApiEmployee = {
  id: string;
  name: string;
  email: string;
  height: number;
  dateOfBirth: string;
  accountStatus: string;
  role: string;
  desk: ApiDesk | null;
};

export type ApiCreateEmployeeRequest = {
  name: string;
  email: string;
  passwordHash: string; 
  dateOfBirth: string; 
  phone: string;
  height: number; 
};

export type ApiLoginResponse = {
  token: string;
  id: string;
};

export type ApiMessage = {
  message: string;
};

export type ApiBeaconAssignment = {
  major: number;
  minor: number;
};

export type ApiTicket = {
  id: string;
  title: string;
  description_Text: string;
  reportTime: string;
  employeeId: string | null;
  deskId: string;
};

export type ApiDepartment={
  id:string;
  major: number;
  startTime: string;
  endTime: string;
  adminId: string| null;
}