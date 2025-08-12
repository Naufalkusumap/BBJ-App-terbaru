import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
  TouchableOpacity,
  Animated,
  Platform,
  Alert,
  Image,
  ScrollView,
  Modal,
  Linking,
} from "react-native";
import { useFonts, Poppins_700Bold } from "@expo-google-fonts/poppins";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import * as Location from "expo-location";

const { width, height } = Dimensions.get("window");

const Card = ({ text }) => (
  <View style={styles.cardContainer}>
    <View style={styles.card}>
      <Text style={styles.text}>{text}</Text>
    </View>
  </View>
);

const Home = () => {
  const router = useRouter();
  const [fontsLoaded] = useFonts({ Poppins: Poppins_700Bold });
  const [showAction, setShowAction] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const mapRef = useRef(null);

  const [location, setLocation] = useState(null);
  const [region, setRegion] = useState({
    latitude: -7.782794123757193,
    longitude: 110.36709914609082,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });

  const [foodNeeds, setFoodNeeds] = useState([]);
  const [foodShares, setFoodShares] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [modalType, setModalType] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [needResponse, shareResponse] = await Promise.all([
        fetch("https://mobile-be.berbagibitesjogja.com/food/need"),
        fetch("https://mobile-be.berbagibitesjogja.com/food/share"),
      ]);

      if (!needResponse.ok || !shareResponse.ok) {
        throw new Error("Gagal mengambil data");
      }

      const needData = await needResponse.json();
      const shareData = await shareResponse.json();

      const processLocations = (data) =>
        data
          .filter(item => item.status === "Accepted" && item.koordinat)
          .map((item) => {
            const [lat, lng] = item.koordinat.split(/,\s*/).map(parseFloat);
            return isNaN(lat) || isNaN(lng) ? null : { ...item, lat, lng };
          })
          .filter(Boolean);

      setFoodNeeds(processLocations(needData));
      setFoodShares(processLocations(shareData));
    } catch (error) {
      Alert.alert("Error", "Gagal mengambil data: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (!fontsLoaded) {
    return <ActivityIndicator size="large" color="#D32F2F" />;
  }

  const toggleActionOptions = () => {
    setShowAction(!showAction);
    if (!showAction) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  };

  const goToUserLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Location permission is required");
        return;
      }

      let currentLocation = await Location.getCurrentPositionAsync({});
      const newRegion = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      };
      
      setLocation({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      });
      
      mapRef.current?.animateToRegion(newRegion, 1000);
    } catch (error) {
      Alert.alert("Error", "Cannot get current location");
    }
  };

  const refreshMap = () => {
    const defaultRegion = {
      latitude: -7.782794123757193,
      longitude: 110.36709914609082,
      latitudeDelta: 0.0922,
      longitudeDelta: 0.0421,
    };
    
    setRegion(defaultRegion);
    setLocation(null);
    mapRef.current?.animateToRegion(defaultRegion, 1000);
    fetchData();
  };

  const openModal = (item, type) => {
    setSelectedItem(item);
    setModalType(type);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedItem(null);
    setModalType(null);
  };

const formatDateTime = (dateString) => {
    if (!dateString) return 'Tidak tersedia';
    
    // Cek apakah ini format ISO string (dari endpoint need)
    if (dateString.includes('T') && dateString.includes('Z')) {
      const date = new Date(dateString);
      
      // Array nama bulan dalam bahasa Indonesia
      const months = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      
      const day = date.getDate();
      const month = months[date.getMonth()];
      const year = date.getFullYear();
      const hours = date.getHours().toString().padStart(2, '0');
      const minutes = date.getMinutes().toString().padStart(2, '0');
      
      return `${day} ${month} ${year}, ${hours}.${minutes}`;
    }
    
    // Jika sudah format yang bagus (dari endpoint share), langsung return
    return dateString;
  };

  const openInGoogleMaps = (latitude, longitude, placeName) => {
    const url = Platform.OS === 'ios' 
      ? `maps:0,0?q=${latitude},${longitude}`
      : `geo:0,0?q=${latitude},${longitude}(${placeName})`;
    
    Linking.openURL(url).catch(() => {
      // Fallback ke web version jika app tidak tersedia
      const webUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
      Linking.openURL(webUrl);
    });
  };

  const getDirections = (latitude, longitude, placeName) => {
    const url = Platform.OS === 'ios'
      ? `https://maps.apple.com/?daddr=${latitude},${longitude}`
      : `google.navigation:q=${latitude},${longitude}`;
    
    Linking.openURL(url).catch(() => {
      // Fallback ke web version
      const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
      Linking.openURL(webUrl);
    });
  };

  const renderModalContent = () => {
    if (!selectedItem) return null;
    
    const isNeed = modalType === 'need';
    
    const commonFields = [
      { label: "Kegiatan/Acara", value: selectedItem.nama_kegiatan },
      // { label: "Tempat", value: selectedItem.nama_tempat },
      { label: "Waktu", value: formatDateTime(selectedItem.waktu) || `${selectedItem.waktu} ${selectedItem.tanggal}` },
      { label: "Jumlah Makanan", value: selectedItem.jumlah_makanan },
      { label: isNeed ? "Pencari" : "Pembagi", 
        value: `${isNeed ? selectedItem.nama_pencari : selectedItem.nama_pembagi} (${isNeed ? selectedItem.nomor_pencari : selectedItem.nomor_pembagi})` },
      { label: "Keterangan", value: selectedItem.keterangan },
    ];

    const tempatField = { label: "Tempat", value: selectedItem.nama_tempat };

    const shareFields = [
      { label: "Makanan", value: `${selectedItem.nama_makanan} - ${selectedItem.jenis_makanan}` },
      { label: "Wadah Makanan", value: selectedItem.wadah_makanan },
      { label: "Diambil", value: selectedItem.makanan_diambil },
      { label: "Kadaluwarsa", value: `${selectedItem.tanggal_kadaluwarsa} ${selectedItem.waktu_kadaluwarsa}` },
      { label: "Waktu baik diambil", value: `${selectedItem.tanggal_anjuran} ${selectedItem.waktu_anjuran}` },
    ];

    const fields = isNeed
  ? [commonFields[0], tempatField, ...commonFields.slice(1)]
  : [...commonFields.slice(0, 1), ...shareFields, ...commonFields.slice(1)];

    return (
      <ScrollView style={styles.modalScrollView}>
        <View style={styles.modalContent}>
          {fields.map((field, index) => (
            <Text key={index} style={styles.modalText}>
              <Text style={styles.modalLabel}>{field.label}: </Text>
              {field.value}
            </Text>
          ))}
          {!isNeed && selectedItem.image_url && (
            <View style={styles.modalImageContainer}>
              <Image
                source={{
                  uri: "https://mobile-be.berbagibitesjogja.com" + selectedItem.image_url,
                }}
                style={styles.modalFoodImage}
                resizeMode="cover"
              />
            </View>
          )}
          
          {/* Action Buttons */}
          <View style={styles.modalActionButtons}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => openInGoogleMaps(selectedItem.lat, selectedItem.lng, selectedItem.nama_tempat)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="place" size={20} color="white" />
              <Text style={styles.actionButtonText}>Lihat di Maps</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.actionButton, styles.routeButton]}
              onPress={() => getDirections(selectedItem.lat, selectedItem.lng, selectedItem.nama_tempat)}
              activeOpacity={0.7}
            >
              <MaterialIcons name="directions" size={20} color="white" />
              <Text style={styles.actionButtonText}>Rute</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  };

  const renderMarkers = (data, type) => 
    data.map((item, index) => (
      <Marker
        key={`${type}-${item.id || index}`}
        coordinate={{ latitude: item.lat, longitude: item.lng }}
        onPress={() => openModal(item, type)}
      >
        <View style={styles.customMarker}>
          <Image
            source={{
              uri: type === 'need' 
                ? "https://mobile-panel.berbagibitesjogja.com/icon/food_b.png"
                : "https://mobile-panel.berbagibitesjogja.com/icon/fast-food-burger.png",
            }}
            style={styles.markerIcon}
            resizeMode="contain"
          />
        </View>
      </Marker>
    ));

  return (
    <View style={{ flex: 1, backgroundColor: "#EFE7F7" }}>
      <Card text="BBJ App" />

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Memuat data...</Text>
        </View>
      )}

      <MapView
        ref={mapRef}
        style={styles.map}
        region={region}
        onRegionChangeComplete={setRegion}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={true}
        showsScale={true}
        zoomEnabled={true}
        scrollEnabled={true}
        pitchEnabled={true}
        rotateEnabled={true}
      >
        {location && (
          <Marker
            coordinate={location}
            title="Lokasi Anda"
            description="Posisi saat ini"
            pinColor="#D32F2F"
          />
        )}
        {renderMarkers(foodNeeds, 'need')}
        {renderMarkers(foodShares, 'share')}
      </MapView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {modalType === 'need' ? "Butuh Makanan" : "Berbagi Makanan"}
              </Text>
              <TouchableOpacity style={styles.closeButton} onPress={closeModal}>
                <MaterialIcons name="close" size={24} color="#D32F2F" />
              </TouchableOpacity>
            </View>
            {renderModalContent()}
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={styles.gpsButton} onPress={goToUserLocation}>
        <MaterialIcons name="gps-fixed" size={24} color="#D32F2F" />
      </TouchableOpacity>

      <TouchableOpacity style={styles.refreshButton} onPress={refreshMap}>
        <MaterialIcons name="refresh" size={24} color="#D32F2F" />
      </TouchableOpacity>

      <View style={styles.infoPanel}>
        <Text style={styles.infoText}>
          Butuh: {foodNeeds.length} | Berbagi: {foodShares.length}
        </Text>
      </View>

      <TouchableOpacity style={styles.addButton} onPress={toggleActionOptions}>
        {!showAction && <MaterialIcons name="add" size={24} color="#D32F2F" />}
        {!showAction && <Text style={styles.addButtonText}>Mulai Aksi</Text>}
      </TouchableOpacity>

      {showAction && (
        <Animated.View style={[styles.actionOptions, { opacity: fadeAnim }]}>
          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => router.push("/addFood")}
          >
            <Text style={styles.optionText}>Tambah Makan</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => router.push("/findFood")}
          >
            <Text style={styles.optionText}>Cari Makanan</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    position: "absolute",
    top: height * 0.08,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 1,
  },
  card: {
    flexDirection: "row",
    backgroundColor: "#F8F9FA",
    borderRadius: 50,
    paddingVertical: 12,
    paddingHorizontal: width * 0.05,
    alignSelf: "center",
    maxWidth: width * 0.9,
    minWidth: width * 0.8,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 3, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  text: {
    color: "#D32F2F",
    fontSize: width * 0.05,
    fontWeight: "bold",
    fontFamily: "Poppins",
    textAlign: "center",
  },
  map: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  gpsButton: {
    position: "absolute",
    bottom: height * 0.13,
    right: width * 0.06,
    backgroundColor: "white",
    padding: width * 0.03,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 3, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  refreshButton: {
    position: "absolute",
    bottom: height * 0.2,
    right: width * 0.06,
    backgroundColor: "white",
    padding: width * 0.03,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 3, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  addButton: {
    position: "absolute",
    bottom: height * 0.05,
    right: width * 0.05,
    flexDirection: "row",
    backgroundColor: "white",
    padding: width * 0.04,
    borderRadius: 15,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 3, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 3,
  },
  addButtonText: {
    color: "#D32F2F",
    fontWeight: "bold",
    marginLeft: width * 0.02,
  },
  actionOptions: {
    position: "absolute",
    bottom: height * 0.1,
    right: width * 0.05,
    backgroundColor: "white",
    borderRadius: 12,
    padding: width * 0.02,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  optionButton: {
    padding: width * 0.04,
    paddingVertical: height * 0.02,
    marginBottom: height * 0.0075,
    backgroundColor: "transparent",
    borderColor: "#D32F2F",
    borderWidth: 1,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  optionText: {
    color: "#D32F2F",
    fontWeight: "bold",
    fontSize: width * 0.035,
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  loadingText: {
    marginTop: 10,
    color: "#D32F2F",
    fontWeight: "bold",
  },
  infoPanel: {
    position: "absolute",
    top: height * 0.15,
    left: width * 0.05,
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  infoText: {
    color: "#D32F2F",
    fontWeight: "bold",
    fontSize: 12,
  },
  customMarker: {
    alignItems: "center",
    justifyContent: "center",
  },
  markerIcon: {
    width: 45,
    height: 45,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "white",
    borderRadius: 20,
    width: width * 0.9,
    maxHeight: height * 0.8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  closeButton: {
    padding: 5,
  },
  modalScrollView: {
    maxHeight: height * 0.9,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#D32F2F",
    flex: 1,
    textAlign: "center",
  },
  modalContent: {
    padding: 20,
    paddingTop: 0,
  },
  modalText: {
    fontSize: 14,
    marginBottom: 8,
    color: "#333",
    lineHeight: 20,
  },
  modalLabel: {
    fontWeight: "bold",
    color: "#D32F2F",
  },
  modalImageContainer: {
    alignItems: "center",
    marginTop: 15,
    marginBottom: 10,
  },
  modalFoodImage: {
    width: width * 0.6,
    height: width * 0.6,
    borderRadius: 10,
  },
  modalActionButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  actionButton: {
    backgroundColor: "#D32F2F",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    flex: 0.48,
  },
  routeButton: {
    backgroundColor: "#2196F3",
  },
  actionButtonText: {
    color: "white",
    fontWeight: "bold",
    marginLeft: 8,
    fontSize: 14,
  },
});

export default Home;