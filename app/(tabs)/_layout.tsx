import { Tabs } from "expo-router";
import { Text } from "react-native";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#7cd3ff",
        tabBarInactiveTintColor: "#556f8a",
        tabBarStyle: {
          backgroundColor: "#081426",
          borderTopColor: "#1d3956",
          borderTopWidth: 1,
        },
        headerStyle: {
          backgroundColor: "#09111f",
        },
        headerTintColor: "#f5fbff",
        headerTitleStyle: {
          fontWeight: "700",
          color: "#f5fbff",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Launches",
          tabBarLabel: "Launches",
          tabBarButtonTestID: "tab-launches",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 18, color }}>🚀</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="nearby"
        options={{
          title: "Nearby",
          tabBarLabel: "Nearby",
          tabBarButtonTestID: "tab-nearby",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 18, color }}>📍</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="notifications"
        options={{
          title: "Alerts",
          tabBarLabel: "Alerts",
          tabBarButtonTestID: "tab-alerts",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 18, color }}>🔔</Text>
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarLabel: "Settings",
          tabBarButtonTestID: "tab-settings",
          tabBarIcon: ({ color }) => (
            <Text style={{ fontSize: 18, color }}>⚙️</Text>
          ),
        }}
      />
    </Tabs>
  );
}
