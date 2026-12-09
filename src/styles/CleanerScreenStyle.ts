import { StyleSheet } from 'react-native';

export const cleanerStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  button: {
    backgroundColor: '#2563eb',
    minHeight: 64,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },

  logoutButton: {
    minHeight: 56,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 'auto',
  },
  logoutText: {
    color: '#b91c1c',
    fontSize: 16,
    fontWeight: '600',
  },

  header: { marginBottom: 32 },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
    marginTop: 4,
  },

  departmentCard: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    backgroundColor: '#fff',
    padding: 24,
    marginBottom: 32,
  },
  departmentLabel: { fontSize: 14, color: '#64748b' },
  departmentName: {
    fontSize: 24,
    fontWeight: '600',
    color: '#2563eb',
    marginTop: 8,
    marginBottom: 24,
  },
  dropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  dropdownList: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    marginTop: 8,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  dropdownItemSelected: { backgroundColor: '#dbeafe' },
  dropdownText: { fontSize: 16 },
  dropdownTextSelected: { color: '#2563eb', fontWeight: '600' },

  footer: {
    marginTop: 16,
    marginBottom: 40,
    paddingHorizontal: 16,
  },
  footerText: {
    fontSize: 13,
    lineHeight: 20,
    color: '#64748b',
    textAlign: 'center',
  },
});