# Fallback coordinates for common districts in Andhra Pradesh (AP) and surrounding states
# Used when exact buyer/seller GPS is missing.

DISTRICT_CENTERS = {
    # Andhra Pradesh
    "VISAKHAPATNAM": (17.6868, 83.2185),
    "EAST GODAVARI": (16.9891, 82.2475),
    "WEST GODAVARI": (16.7107, 81.1018),
    "GUNTUR": (16.3067, 80.4365),
    "KRISHNA": (16.5062, 80.6480),
    "NELLORE": (14.4426, 79.9865),
    "CHITTOOR": (13.6288, 79.4192),
    "KURNOOL": (15.8281, 78.0373),
    "ANANTAPUR": (14.6819, 77.6006),
    "KADAPA": (14.4673, 78.8242),
    "YSR KADAPA": (14.4673, 78.8242),
    "PRAKASAM": (15.5057, 80.0494),
    "SRIKAKULAM": (18.2969, 83.8938),
    "VIZAG": (17.6868, 83.2185),
    "VIZAGAPATNAM": (17.6868, 83.2185),
    "VIZIANAGARAM": (18.1122, 83.3955),
    "VIZIANAGRAM": (18.1122, 83.3955),
    "VIZIANGARAM": (18.1122, 83.3955),
    "VIZANAGRAM": (18.1122, 83.3955),
    "VIZM": (18.1122, 83.3955),
    
    # Major Cities Fallbacks
    "VIJAYAWADA": (16.5062, 80.6480),
    "KAKINADA": (16.9891, 82.2475),
    "TIRUPATI": (13.6288, 79.4192),
    "HYDERABAD": (17.3850, 78.4867),
    "SECUNDERABAD": (17.4399, 78.4983),
    "WARANGAL": (17.9689, 79.5941),
}

# Mapping of Pincodes to Coordinates (Common areas in AP/Telangana)
PINCODE_COORDINATES = {
    "533001": (16.9891, 82.2475), # Kakinada
    "530001": (17.6868, 83.2185), # Visakhapatnam
    "520001": (16.5062, 80.6480), # Vijayawada
    "522002": (16.3067, 80.4365), # Guntur
    "517501": (13.6288, 79.4192), # Tirupati
    "518001": (15.8281, 78.0373), # Kurnool
    "515001": (14.6819, 77.6006), # Anantapur
    "500001": (17.3850, 78.4867), # Hyderabad Central
    "500032": (17.4447, 78.3483), # Hyderabad (Gachibowli/Financial Dist)
    "535002": (18.1250, 83.4100), # Vizianagaram (Rajeev Nagar/Dasannapeta side)
    "533430": (17.2033, 82.3551), # Dharmavaram/Prathipadu area
    "533432": (17.2000, 82.3600), # Prathipadu nearby area
    "532001": (18.2969, 83.8938), # Srikakulam
    "532005": (18.2900, 83.9000), # Srikakulam area
    "533101": (17.0005, 81.7835), # Rajahmundry
    "521001": (16.1681, 81.1306), # Machilipatnam
    "524001": (14.4426, 79.9865), # Nellore
    "535003": (18.1100, 83.4000), # Vizianagaram (another area)
    "535215": (18.0882, 83.3032), # Pedavemali (Gantyada mandal)
}

def get_district_coordinates(district_name: str, state_name: str = None):
    """Returns (lat, lng) or (None, None) if not found."""
    if not district_name:
        return None, None
    
    name = district_name.upper().strip()
    return DISTRICT_CENTERS.get(name, (None, None))
