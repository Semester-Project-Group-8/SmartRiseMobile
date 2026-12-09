import { useEffect, useState } from "react";
import { View, Text, Pressable, ActivityIndicator, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { userStyles } from '../styles/UserScreenStyle';
import { detectDesk, getDeskById, setDeskHeight } from "../services/api";
import type { Desk } from "../types/desk";
import { BeaconScanner } from '../services/beaconScanner';
import { useAuth } from '../context/AuthContext';
import { usePresets } from '../context/PresetsContext';
import { useAutoRefreshPresets } from '../hooks/useAutoRefreshPresets';
function Header({ name }: { name: string }) {
    const navigation = useNavigation<any>();
    return (
        <View style={userStyles.header}>
            <Text style={userStyles.title}>Welcome Back {'\n'} {name}</Text>
            <Pressable
                style={userStyles.profileIcon}
                onPress={() => navigation.navigate('UserProfile')}
                accessibilityLabel="Profile">
                <Text style={userStyles.profileLetter}>{name.charAt(0).toUpperCase() || 'U'}</Text>
            </Pressable>
        </View>
    );
}

export default function UserScreen() {
    const { user, logout } = useAuth();
    const [desk, setDesk] = useState<Desk | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isConnected, setIsConnected] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
        if (isLoggingOut) {
            return;
        }

        setIsLoggingOut(true);
        try {
            if (isConnected) {
                await detectDesk('exited');
            }
            await logout();
        } catch (error) {
            setIsLoggingOut(false);
            Alert.alert(
                'Could not log out',
                error instanceof Error ? error.message : 'Please try again.',
            );
        }
    };

    useEffect(() => {
        setIsConnected(false);

        const enteredSubscription = BeaconScanner.addListener(
            'beaconEntered',
            () => setIsConnected(true),
        );

        const exitedSubscription = BeaconScanner.addListener(
            'beaconExited',
            () => setIsConnected(false),
        );

        return () => {
            enteredSubscription.remove();
            exitedSubscription.remove();
        };
    }, [user?.id]);

    useEffect(() => {
        const loadDesk = async () => {
            if (!user?.assignedDeskID) {
                setLoading(false);
                return;
            }
            try {
                setDesk(await getDeskById(user.assignedDeskID));
            } catch (e) {
                setError((e as Error).message);
            } finally {
                setLoading(false);
            }
        };
        loadDesk();
    }, [user]);
    useAutoRefreshPresets();
    return (
        <View style={userStyles.container}>
            <Header name={user?.name ?? 'User'} />

            {loading && <ActivityIndicator />}
            {!loading && error !== '' && <Text>{error}</Text>}
            {!loading && error === '' && !desk && <Text>No desk assigned yet.</Text>}
            {!loading && desk && <YourDesk desk={desk} isConnected={isConnected}/>}

            <Text style={userStyles.PresetTextHeader}>Presets</Text>
            <Preset desk={desk} />
            <Profile />
            <Pressable
                onPress={() => void handleLogout()}
                disabled={isLoggingOut}
                style={{ padding: 16, alignItems: 'center' }}>
                <Text style={{ color: '#b91c1c', fontWeight: '600' }}>
                    {isLoggingOut ? 'Logging out...' : 'Log out'}
                </Text>
            </Pressable>
        </View>
    );
}

function YourDesk({ desk, isConnected }: { desk: Desk; isConnected: boolean }) {
    return (
        <View style={userStyles.DeskView}>
            <View style={userStyles.deskHeader}>
                <Text style={userStyles.CurrentDesk}>Your current desk</Text>
                <View style={userStyles.ButtonConnect}>
                    <Text style={userStyles.connectText}>
                        {isConnected ? 'Connected' : 'Disconnected'}
                    </Text>
                </View>
            </View>
            <Text style={userStyles.DeskNumberText}>
                Desk number: {desk.deskNum}
            </Text>
            <Text style={userStyles.CurrentHeightText}>
                Current Height: {desk.currentHeight}cm
            </Text>
        </View>
    );
}

function Preset({ desk }: { desk: Desk | null }) {
    const { sit: savedSit, stand: savedStand } = usePresets();
    const moveTo = async (height: number) => {
        if (!desk) return;
        try {
            await setDeskHeight(height, desk.externalDeskId);
        } catch (e) {
            console.warn((e as Error).message);
        }
    };
    return (
        <View style={userStyles.PresetView}>
            <Pressable style={userStyles.Preset} onPress={() => moveTo(savedSit)}>
                <Text style={userStyles.PresetText}>Sit</Text>
                <Text style={userStyles.PresetSubText}>{savedSit} cm</Text>
            </Pressable>
            <Pressable style={userStyles.Preset} onPress={() => moveTo(savedStand)}>
                <Text style={userStyles.PresetText}>Stand</Text>
                <Text style={userStyles.PresetSubText}>{savedStand}cm</Text>
            </Pressable>
        </View>
    );
}

function Profile() {
    const navigation = useNavigation<any>();
    return (
        <View style={userStyles.ProfileView}>
            <Pressable style={userStyles.Profile} onPress={() => navigation.navigate('Information')}
                accessibilityLabel="Information">
                <Text>Info</Text>
            </Pressable>
        </View>
    )
}
