import { View, Text, Pressable, Alert,ScrollView  } from 'react-native';
import { useEffect, useState } from "react";
import { UserProfileScreenStyle } from '../styles/UserProfileScreenStyle';
import { usePresets } from '../context/PresetsContext';
import { useAuth } from '../context/AuthContext';
import { getDeskById, updatePresets } from '../services/api';
import { RadioButton } from 'react-native-paper';
import type { User } from '../types/user';
import type { Desk } from '../types/desk';
import { useAutoRefreshPresets } from '../hooks/useAutoRefreshPresets';
const ROLE_LABELS = { user: 'User', cleaner: 'Cleaner', admin: 'Admin' };

export default function UserProfileScreen() {
    useAutoRefreshPresets();
    const { user } = useAuth();
    const [desk, setDesk] = useState<Desk | null>(null);

    useEffect(() => {
        const loadDesk = async () => {
            if (!user?.assignedDeskID) return;
            try {
                setDesk(await getDeskById(user.assignedDeskID));
            } catch {
            }
        };
        loadDesk();
    }, [user]);

    if (!user) {
        return <Text>Not logged in.</Text>;
    }
    return (
         <ScrollView>
            <Header user={user} />
            <Account user={user} desk={desk} />
            <Presets user={user} />
        </ScrollView>
    );
}

function fullName(user: User) {
    return `${user.name} ${user.surname}`.trim();
}

function Header({ user }: { user: User }) {
    return (
        <View style={UserProfileScreenStyle.Header}>
            <Text style={UserProfileScreenStyle.ProfileLogo}>{user.name.charAt(0).toUpperCase() || 'U'}</Text>
            <Text style={UserProfileScreenStyle.ProfileName}>{fullName(user)}</Text>
            <Text style={UserProfileScreenStyle.ProfileType}>{ROLE_LABELS[user.role]}</Text>
        </View>
    );
}

function Account({ user, desk }: { user: User; desk: Desk | null }) {
    let deskText = 'None';
    if (desk) {
        deskText = `Desk ${desk.deskNum}`;
    } else if (user.assignedDeskID) {
        deskText = 'Unknown';
    }

    return (
        <View>
            <Text style={UserProfileScreenStyle.Text}>Account</Text>
            <View style={UserProfileScreenStyle.Table}>
                <View style={UserProfileScreenStyle.Row}>
                    <Text>Name</Text>
                    <Text>{fullName(user)}</Text>
                </View>
                <View style={UserProfileScreenStyle.Row}>
                    <Text>Email</Text>
                    <Text>{user.email ?? '—'}</Text>
                </View>
                <View style={UserProfileScreenStyle.Row}>
                    <Text>Preferred Desk</Text>
                    <Text>{deskText}</Text>
                </View>
                <View style={UserProfileScreenStyle.Row}>
                    <Text>Height</Text>
                    <Text>{user.height ? `${user.height} cm` : '—'}</Text>
                </View>
                <View style={UserProfileScreenStyle.RowBottom}>
                    <Text>Date Of Birth</Text>
                    <Text>{user.dateOfBirth ?? '—'}</Text>
                </View>
            </View>
        </View>
    );
}

function clamp(height: number) {
    return Math.min(150, Math.max(30, height));
}

function Presets({ user }: { user: User }) {
    const { sit: savedSit, stand: savedStand, mode: savedMode, savePresets } = usePresets();
    const [sit, setSit] = useState(savedSit);
    const [stand, setStand] = useState(savedStand);
    const [saving, setSaving] = useState(false);
    const [mode, setMode] = useState(savedMode);

    
    const [shownSaved, setShownSaved] = useState({ savedSit, savedStand, savedMode });
    if (shownSaved.savedSit !== savedSit || shownSaved.savedStand !== savedStand || shownSaved.savedMode !== savedMode) {
        setShownSaved({ savedSit, savedStand, savedMode });
        setSit(savedSit);
        setStand(savedStand);
        setMode(savedMode);
    }

    const handleSave = async () => {
        setSaving(true);
        try {
            await savePresets(sit, stand, mode);
           
            if (!user.assignedDeskID) {
                Alert.alert('Saved on this phone', 'You need a desk before presets can be saved to the server.');
                return;
            }

            await updatePresets(user.id, mode, sit, stand);
            Alert.alert('Saved', 'Your presets were saved.');
        } catch (e) {
            Alert.alert('Saved on this phone only', `Couldn't save to the server: ${(e as Error).message}`);
        } finally {
            setSaving(false);
        }
    };

    return (
        
        <View>
            <Text style={UserProfileScreenStyle.Text}>My Presets</Text>
            <View style={UserProfileScreenStyle.Table}>
                <View style={UserProfileScreenStyle.Row}>
                    <Text>Sit</Text>
                    <View style={UserProfileScreenStyle.SizeChange}>
                        <Pressable style={UserProfileScreenStyle.ChangeButton} onPress={() => setSit(clamp(sit + 1))} >
                            <Text style={UserProfileScreenStyle.ButtonText}>+</Text>
                        </Pressable>
                        <Text style={UserProfileScreenStyle.HeightText}>{sit} cm</Text>
                        <Pressable style={UserProfileScreenStyle.ChangeButton} onPress={() => setSit(clamp(sit - 1))}>
                            <Text style={UserProfileScreenStyle.ButtonText}>-</Text>
                        </Pressable>
                    </View>
                </View>
                <View style={UserProfileScreenStyle.RowBottom}>
                    <Text>Stand</Text>
                    <View style={UserProfileScreenStyle.SizeChange}>
                        <Pressable style={UserProfileScreenStyle.ChangeButton} onPress={() => setStand(clamp(stand + 1))}>
                            <Text style={UserProfileScreenStyle.ButtonText}>+</Text>
                        </Pressable>
                        <Text style={UserProfileScreenStyle.HeightText}>{stand} cm</Text>
                        <Pressable style={UserProfileScreenStyle.ChangeButton} onPress={() => setStand(clamp(stand - 1))}>
                            <Text style={UserProfileScreenStyle.ButtonText}>-</Text>
                        </Pressable>
                    </View>

                </View>
            </View>
            <Text style={UserProfileScreenStyle.Text}>My preferred height is:</Text>
            <View style={UserProfileScreenStyle.Table}>
                <RadioButton.Group onValueChange={value => setMode(value as 'stand' | 'sit')} value={mode}>
                    <RadioButton.Item
                        label="Stand"
                        value="stand"
                        color="#2563eb"
                        style={UserProfileScreenStyle.Row}
                        labelStyle={UserProfileScreenStyle.RadioLabel}
                    />
                    <RadioButton.Item
                        label="Sit"
                        value="sit"
                        color="#2563eb"
                        style={UserProfileScreenStyle.RowBottom}
                        labelStyle={UserProfileScreenStyle.RadioLabel}
                    />
                </RadioButton.Group>
            </View>
            <Pressable
                style={({ pressed }) => [UserProfileScreenStyle.SaveButton, (pressed || saving) && UserProfileScreenStyle.SaveButtonPressed]}
                onPress={handleSave}
                disabled={saving}>
                <Text style={UserProfileScreenStyle.SaveButtonText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
            </Pressable>

        </View>
    );
}
