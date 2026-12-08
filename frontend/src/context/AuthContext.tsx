import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  apiGetMe,
  apiLogin,
  apiRegister,
  apiRegisterDriver,
  apiRegisterDriverFull,
  AuthResponse,
  setApiAuthToken,
} from '../services/api';
import {
  DriverProfile,
  GeoPoint,
  User,
  UserRole,
  Vehicle,
  VehicleType,
} from '../types/campusRide';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  driver: DriverProfile | null;
  vehicles: Vehicle[];
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  loginAsDemoAdmin: () => Promise<User>;
  register: (payload: {
    full_name: string;
    phone_number: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<User>;
  registerDriverFull: (payload: {
    full_name: string;
    phone_number: string;
    email: string;
    password: string;
    current_location: GeoPoint;
    vehicle_type: VehicleType;
    license_plate: string;
    vehicle_brand: string;
  }) => Promise<AuthResponse>;
  upgradeToDriver: (payload: {
    current_location: GeoPoint;
    vehicle_type?: VehicleType;
    license_plate?: string;
    vehicle_brand?: string;
  }) => Promise<AuthResponse>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  setDriverAndVehicles: (driver: DriverProfile | null, vehicles: Vehicle[]) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const applyAuthSession = useCallback((res: AuthResponse) => {
    if (res.token) {
      setApiAuthToken(res.token);
      setToken(res.token);
    }
    setUser(res.user);
    setDriver(res.driver);
    setVehicles(res.vehicles);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiLogin(email, password);
      applyAuthSession(res);
      return res.user;
    },
    [applyAuthSession]
  );

  const loginAsDemoAdmin = useCallback(async () => {
    return login('admin@ubb.ac.id', 'campus123');
  }, [login]);

  const register = useCallback(
    async (payload: {
      full_name: string;
      phone_number: string;
      email: string;
      password: string;
      role: UserRole;
    }) => {
      const res = await apiRegister(payload);
      applyAuthSession(res);
      return res.user;
    },
    [applyAuthSession]
  );

  const registerDriverFull = useCallback(
    async (payload: {
      full_name: string;
      phone_number: string;
      email: string;
      password: string;
      current_location: GeoPoint;
      vehicle_type: VehicleType;
      license_plate: string;
      vehicle_brand: string;
    }) => {
      const res = await apiRegisterDriverFull(payload);
      applyAuthSession(res);
      return res;
    },
    [applyAuthSession]
  );

  const upgradeToDriver = useCallback(
    async (payload: {
      current_location: GeoPoint;
      vehicle_type?: VehicleType;
      license_plate?: string;
      vehicle_brand?: string;
    }) => {
      const res = await apiRegisterDriver(payload);
      applyAuthSession(res);
      return res;
    },
    [applyAuthSession]
  );

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
    setDriver(null);
    setVehicles([]);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    const res = await apiGetMe();
    setUser(res.user);
    setDriver(res.driver);
    setVehicles(res.vehicles);
  }, [token]);

  const setDriverAndVehicles = useCallback(
    (nextDriver: DriverProfile | null, nextVehicles: Vehicle[]) => {
      setDriver(nextDriver);
      setVehicles(nextVehicles);
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        driver,
        vehicles,
        isAuthenticated: Boolean(token && user),
        login,
        loginAsDemoAdmin,
        register,
        registerDriverFull,
        upgradeToDriver,
        logout,
        refreshProfile,
        setDriverAndVehicles,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
