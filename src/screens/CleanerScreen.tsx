import { useEffect, useState } from "react";
import { View, Text, Pressable, Alert, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { cleanerStyles } from "../styles/CleanerScreenStyle";
import { getUserDepartments, liftDepartmentDesks } from "../services/api";
import { ApiDepartment } from "../types/api";
import { useAuth } from '../context/AuthContext';





function Header() {
  return (
    <View style={cleanerStyles.header}>
      <Text style={cleanerStyles.title}>Welcome</Text>
      <Text style={cleanerStyles.subtitle}>
        Have a good shift!
      </Text>
    </View>
  );
}

export default function CleanerScreen() {
  const {user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const [lifting, setLifting] = useState(false);
  const [departments, setDepartments] = useState<ApiDepartment[]>([]);
  const [department, setDepartment] = useState<ApiDepartment | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getUserDepartments(user.id)
      .then((list) => {
        setDepartments(list);
        setDepartment(list[0] ?? null);
      })
      .catch((e) => Alert.alert('Could not load departments', (e as Error).message))
      .finally(() => setLoading(false));
  }, [user]);

  const handleLift = async () => {
    if (!department) return;
    setLifting(true);
    try {
      await liftDepartmentDesks(department.id);
      Alert.alert('Done', `Tables in Department ${department.major} are going up.`);
    } catch (e) {
      Alert.alert('Could not lift the tables', (e as Error).message);
    } finally {
      setLifting(false);
    }
  };

  return (
    <ScrollView
      style={cleanerStyles.screen}
      contentContainerStyle={[
        cleanerStyles.container,
        { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 },
      ]}
    >
      <Header></Header>
      <DepartmentCard
        departments={departments}
        department={department}
        loading={loading}
        onChange={setDepartment}
      />
      <Pressable
        style={[cleanerStyles.button, (lifting || !department) && { opacity: 0.6 }]}
        onPress={handleLift}
        disabled={lifting || !department}
      >
        <Text style={cleanerStyles.buttonText}>{lifting ? 'Lifting...' : 'Lift up tables in this department'}</Text>
      </Pressable>
      <Footer></Footer>
      <Pressable onPress={logout} style={cleanerStyles.logoutButton}>
        <Text style={cleanerStyles.logoutText}>Log out</Text>
      </Pressable>
    </ScrollView>
  )
}

function departmentLabel(department: ApiDepartment) {
  return `Department ${department.major}`;
}

function DepartmentCard({ departments, department, loading, onChange }: {
  departments: ApiDepartment[];
  department: ApiDepartment | null;
  loading: boolean;
  onChange: (department: ApiDepartment) => void;
}) {
  const [open, setOpen] = useState(false);

  const handleSelect = (selected: ApiDepartment) => {
    onChange(selected);
    setOpen(false);
  };

  if (loading) {
    return (
      <View style={cleanerStyles.departmentCard}>
        <Text style={cleanerStyles.departmentLabel}>Loading your departments...</Text>
      </View>
    );
  }

  if (!department) {
    return (
      <View style={cleanerStyles.departmentCard}>
        <Text style={cleanerStyles.departmentLabel}>
          You&apos;re not assigned to any department. Please contact your admin.
        </Text>
      </View>
    );
  }

  return (
    <View style={cleanerStyles.departmentCard}>
      <Text style={cleanerStyles.departmentLabel}>Your current department</Text>
      <Text style={cleanerStyles.departmentName}>{departmentLabel(department)}</Text>

      <Pressable
        style={cleanerStyles.dropdown}
        onPress={() => setOpen(prev => !prev)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={cleanerStyles.dropdownText}>Change department</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color="#64748b" />
      </Pressable>

      {open && (
        <View style={cleanerStyles.dropdownList}>
          {departments.map(item => {
            const selected = item.id === department.id;
            return (
              <Pressable
                key={item.id}
                style={[cleanerStyles.dropdownItem, selected && cleanerStyles.dropdownItemSelected]}
                onPress={() => handleSelect(item)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[cleanerStyles.dropdownText, selected && cleanerStyles.dropdownTextSelected]}>
                  {departmentLabel(item)}
                </Text>
                {selected && <Ionicons name="checkmark" size={20} color="#2563eb" />}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

function Footer() {
  return (
    <View style={cleanerStyles.footer}>
      <Text style={cleanerStyles.footerText}>
        If the tables don&apos;t lift or the button isn&apos;t working, please contact your admin.
      </Text>
    </View>
  );
}
