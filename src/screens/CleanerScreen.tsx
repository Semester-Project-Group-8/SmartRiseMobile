import { useState } from "react";
import { View, Text, Pressable, Alert, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { cleanerStyles } from "../styles/CleanerScreenStyle";
import { setAllDeskHeights } from "../services/api";

import { useAuth } from '../context/AuthContext';

type Department = { id: string; name: string };

// TODO: placeholder data, replace once the department endpoints exist.
const DEPARTMENTS: Department[] = [
  { id: '1', name: 'Department 1' },
  { id: '2', name: 'Department 2' },
  { id: '3', name: 'Department 3' },
  { id: '4', name: 'Department 4' },
  { id: '5', name: 'Department 5' },
];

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
  const { logout } = useAuth();
  const insets = useSafeAreaInsets();
  const [lifting, setLifting] = useState(false);
  const [department, setDepartment] = useState<Department>(DEPARTMENTS[0]);

  const handleLift = async () => {
    setLifting(true);
    try {
      await setAllDeskHeights(140);
      Alert.alert('Done', 'All tables are going up.');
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
      <DepartmentCard department={department} onChange={setDepartment} />
      <Pressable
        style={[cleanerStyles.button, lifting && { opacity: 0.6 }]}
        onPress={handleLift}
        disabled={lifting}
      >
        <Text style={cleanerStyles.buttonText}>{lifting ? 'Lifting...' : 'Lift up all tables'}</Text>
      </Pressable>
      <Footer></Footer>
      <Pressable onPress={logout} style={cleanerStyles.logoutButton}>
        <Text style={cleanerStyles.logoutText}>Log out</Text>
      </Pressable>
    </ScrollView>
  )
}

function DepartmentCard({ department, onChange }: {
  department: Department;
  onChange: (department: Department) => void;
}) {
  const [open, setOpen] = useState(false);

  const handleSelect = (selected: Department) => {
    onChange(selected);
    setOpen(false);
  };

  return (
    <View style={cleanerStyles.departmentCard}>
      <Text style={cleanerStyles.departmentLabel}>Your current department</Text>
      <Text style={cleanerStyles.departmentName}>{department.name}</Text>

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
          {DEPARTMENTS.map(item => {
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
                  {item.name}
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
