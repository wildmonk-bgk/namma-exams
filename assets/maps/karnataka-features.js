/* Physical features of Karnataka for the 3D relief viewer and the relief builder (assets/maps/tools/build-relief.py).
   Coordinates are [longitude, latitude] (approximate, read from OpenStreetMap / Wikipedia; good to a few km).
   Heights in metres are the verified figures listed in each lesson's sources.md. River courses are generalised.
   Lists of places run north to south (or west to east), never alphabetically. */
window.KA_FEATURES = {
  "peaks": [
    {"id": "kodachadri", "name": "Kodachadri", "kn": "ಕೊಡಚಾದ್ರಿ", "h": 1343, "at": [74.871, 13.861], "district": "Shivamogga"},
    {"id": "bababudangiri", "name": "Baba Budangiri", "kn": "ಬಾಬಾ ಬುಡನ್‌ಗಿರಿ", "h": 1895, "at": [75.751, 13.421], "district": "Chikkamagaluru"},
    {"id": "mullayanagiri", "name": "Mullayanagiri", "kn": "ಮುಳ್ಳಯ್ಯನಗಿರಿ", "h": 1930, "at": [75.721, 13.390], "district": "Chikkamagaluru"},
    {"id": "kudremukh", "name": "Kudremukh", "kn": "ಕುದುರೆಮುಖ", "h": 1892, "at": [75.265, 13.130], "district": "Chikkamagaluru"},
    {"id": "pushpagiri", "name": "Pushpagiri", "kn": "ಪುಷ್ಪಗಿರಿ", "h": 1712, "at": [75.657, 12.650], "district": "Kodagu"},
    {"id": "tadiandamol", "name": "Tadiandamol", "kn": "ತಡಿಯಂಡಮೋಳ್", "h": 1748, "at": [75.635, 12.228], "district": "Kodagu"}
  ],
  "hills": [
    {"id": "madhugiri", "name": "Madhugiri", "kn": "ಮಧುಗಿರಿ", "h": 1200, "at": [77.198, 13.662], "district": "Tumakuru"},
    {"id": "nandi", "name": "Nandi Hills", "kn": "ನಂದಿ ಬೆಟ್ಟ", "h": 1478, "at": [77.683, 13.370], "district": "Chikkaballapura"},
    {"id": "devarayanadurga", "name": "Devarayanadurga", "kn": "ದೇವರಾಯನದುರ್ಗ", "h": 1150, "at": [77.209, 13.372], "district": "Tumakuru", "noHeight": true},
    {"id": "savandurga", "name": "Savandurga", "kn": "ಸಾವನದುರ್ಗ", "h": 1226, "at": [77.293, 12.919], "district": "Bengaluru South"},
    {"id": "chamundi", "name": "Chamundi Hills", "kn": "ಚಾಮುಂಡಿ ಬೆಟ್ಟ", "h": 1060, "at": [76.670, 12.273], "district": "Mysuru"},
    {"id": "mmhills", "name": "MM Hills", "kn": "ಮಲೆ ಮಹದೇಶ್ವರ ಬೆಟ್ಟ", "h": 1300, "at": [77.560, 12.050], "district": "Chamarajanagara", "noHeight": true},
    {"id": "brhills", "name": "BR Hills", "kn": "ಬಿಳಿಗಿರಿರಂಗನ ಬೆಟ್ಟ", "h": 1800, "at": [77.150, 12.000], "district": "Chamarajanagara", "noHeight": true}
  ],
  "passes": [
    {"id": "chorla", "name": "Chorla ghat", "from": [74.45, 15.72], "via": [74.20, 15.64], "to": [74.05, 15.60], "link": "Belagavi – Goa (Sattari)"},
    {"id": "anmod", "name": "Anmod ghat", "from": [74.55, 15.42], "via": [74.37, 15.43], "to": [74.22, 15.38], "link": "Belagavi/Dharwad – Goa (Mollem)"},
    {"id": "anshi", "name": "Anshi ghat", "from": [74.62, 15.25], "via": [74.38, 14.99], "to": [74.18, 14.90], "link": "Dandeli – Karwar (Kadra)"},
    {"id": "arebail", "name": "Arebail ghat", "from": [74.72, 14.96], "via": [74.56, 14.74], "to": [74.32, 14.66], "link": "Yellapura – Ankola · NH-52"},
    {"id": "devimane", "name": "Devimane ghat", "from": [74.84, 14.62], "via": [74.60, 14.52], "to": [74.42, 14.43], "link": "Sirsi – Kumta"},
    {"id": "kollur", "name": "Kollur ghat", "from": [75.20, 13.95], "via": [74.905, 13.870], "to": [74.65, 13.80], "link": "Shivamogga – Byndoor"},
    {"id": "hulikal", "name": "Hulikal ghat", "from": [75.03, 13.86], "via": [74.985, 13.760], "to": [74.70, 13.63], "link": "Hosanagara – Kundapura"},
    {"id": "agumbe", "name": "Agumbe ghat", "from": [75.23, 13.69], "via": [75.090, 13.505], "to": [74.75, 13.34], "link": "Thirthahalli – Udupi"},
    {"id": "charmadi", "name": "Charmadi ghat", "from": [75.60, 13.13], "via": [75.452, 13.068], "to": [75.30, 12.98], "link": "Mudigere – Belthangady"},
    {"id": "shiradi", "name": "Shiradi ghat", "from": [75.79, 12.94], "via": [75.683, 12.782], "to": [75.45, 12.73], "link": "Sakleshpur – Gundya · NH-75"},
    {"id": "bisle", "name": "Bisle ghat", "from": [75.78, 12.90], "via": [75.70, 12.72], "to": [75.61, 12.66], "link": "Sakleshpur – Kukke Subrahmanya"},
    {"id": "sampaje", "name": "Sampaje ghat", "from": [75.74, 12.42], "via": [75.598, 12.470], "to": [75.40, 12.56], "link": "Madikeri – Sullia · NH-275"}
  ],
  "coast": [
    {"id": "karwar", "name": "Karwar", "at": [74.129, 14.813]},
    {"id": "gokarna", "name": "Gokarna · Om beach", "at": [74.318, 14.520]},
    {"id": "murudeshwar", "name": "Murudeshwar", "at": [74.489, 14.094]},
    {"id": "netrani", "name": "Netrani Island", "at": [74.331, 14.016]},
    {"id": "maravanthe", "name": "Maravanthe", "at": [74.655, 13.703]},
    {"id": "stmarys", "name": "St Mary's Islands", "at": [74.672, 13.379]},
    {"id": "mangaluru", "name": "Mangaluru", "at": [74.856, 12.914]}
  ],
  "places": [
    {"id": "agumbe", "name": "Agumbe", "at": [75.091, 13.503]},
    {"id": "challakere", "name": "Challakere", "at": [76.652, 14.312]},
    {"id": "bengaluru", "name": "Bengaluru", "at": [77.591, 12.972]},
    {"id": "hosapete", "name": "Hosapete", "at": [76.390, 15.269]},
    {"id": "vijayapura", "name": "Vijayapura", "at": [75.710, 16.830]},
    {"id": "udupi", "name": "Udupi", "at": [74.748, 13.341]},
    {"id": "tumakuru", "name": "Tumakuru", "at": [77.101, 13.340]},
    {"id": "jog", "name": "Jog Falls", "at": [74.812, 14.229]},
    {"id": "bhimgad", "name": "Bhimgad", "at": [74.37, 15.52]},
    {"id": "amagaon", "name": "Amagaon", "at": [74.26, 15.57]},
    {"id": "dandeli", "name": "Dandeli", "at": [74.62, 15.25]},
    {"id": "yana", "name": "Yana", "at": [74.56, 14.57]},
    {"id": "sirsi", "name": "Sirsi", "at": [74.84, 14.62]},
    {"id": "ambuthirtha", "name": "Ambuthirtha", "at": [75.17, 13.75]},
    {"id": "kemmangundi", "name": "Kemmangundi", "at": [75.754, 13.555]},
    {"id": "gangamoola", "name": "Gangamoola", "at": [75.26, 13.24]},
    {"id": "sakleshpur", "name": "Sakleshpur", "at": [75.78, 12.94]},
    {"id": "kukke", "name": "Kukke Subrahmanya", "at": [75.61, 12.66]},
    {"id": "madikeri", "name": "Madikeri", "at": [75.739, 12.42]},
    {"id": "talakaveri", "name": "Talakaveri", "at": [75.49, 12.385]},
    {"id": "brahmagiri", "name": "Brahmagiri", "at": [76.02, 11.95]}
  ],
  "crest": [
    [73.75, 18.10, 1200], [73.68, 17.30, 1150], [73.95, 16.55, 900], [74.12, 16.05, 820], [74.33, 15.62, 780],
    [74.55, 15.25, 680], [74.70, 14.90, 640], [74.80, 14.45, 640], [74.86, 14.05, 720], [74.92, 13.84, 1050],
    [75.08, 13.50, 860], [75.25, 13.15, 1250], [75.45, 12.97, 1080], [75.66, 12.72, 1100], [75.62, 12.35, 1180],
    [75.85, 12.00, 1250], [76.10, 11.75, 1050], [76.50, 11.45, 1700], [76.85, 11.30, 1900]
  ],
  "ridges": [
    {"name": "Baba Budan range", "from": [75.62, 13.32], "to": [75.83, 13.47], "h": 1650, "w": 4},
    {"name": "Kudremukh range", "from": [75.14, 13.26], "to": [75.36, 13.04], "h": 1550, "w": 4},
    {"name": "Brahmagiri", "from": [75.93, 11.96], "to": [76.12, 11.92], "h": 1400, "w": 3},
    {"name": "BR Hills range", "from": [77.10, 12.28], "to": [77.20, 11.86], "h": 1500, "w": 5},
    {"name": "MM Hills", "from": [77.48, 12.18], "to": [77.66, 11.96], "h": 1150, "w": 5},
    {"name": "Chitradurga hills", "from": [76.38, 14.40], "to": [76.85, 13.42], "h": 950, "w": 3},
    {"name": "Sandur hills", "from": [76.42, 15.20], "to": [76.68, 15.04], "h": 1000, "w": 4},
    {"name": "Nilgiris", "from": [76.55, 11.42], "to": [76.85, 11.38], "h": 2300, "w": 14}
  ],
  "plateau": [
    [74.50, 15.85, 760], [75.01, 15.46, 750], [75.12, 15.36, 670], [75.71, 16.83, 600], [75.70, 16.18, 530], [75.63, 15.43, 650],
    [76.83, 17.33, 450], [77.52, 17.91, 660], [77.14, 16.77, 390], [77.36, 16.20, 400], [76.15, 15.35, 530], [76.39, 15.27, 470],
    [76.92, 15.14, 490], [75.40, 14.79, 570], [75.92, 14.47, 600], [75.57, 13.93, 570], [76.40, 14.23, 730], [77.10, 13.34, 820],
    [77.73, 13.43, 900], [78.13, 13.14, 850], [77.59, 12.97, 920], [77.28, 12.72, 750], [76.90, 12.52, 680], [76.64, 12.30, 770],
    [76.94, 11.93, 680], [76.10, 13.00, 950], [75.77, 13.32, 1060], [75.74, 12.42, 1150], [74.83, 14.62, 600], [74.71, 14.96, 550],
    [75.03, 14.17, 590], [74.82, 16.17, 600], [75.06, 16.73, 560], [76.65, 14.31, 520], [77.20, 13.66, 760],
    [74.24, 16.70, 570], [74.58, 16.85, 550], [75.91, 17.66, 460], [76.57, 18.40, 630], [78.47, 17.38, 540], [77.98, 16.74, 500],
    [78.04, 15.83, 280], [77.60, 14.68, 350], [77.50, 13.83, 620], [79.10, 13.22, 330], [78.21, 12.52, 500], [77.83, 12.74, 880],
    [78.16, 12.13, 470], [78.15, 11.66, 280], [77.72, 11.34, 180], [76.96, 11.00, 410], [76.08, 11.61, 780]
  ],
  "rivers": [
    {"id": "krishna", "name": "Krishna", "size": 3, "path": [[74.55, 16.85], [74.95, 16.62], [75.25, 16.55], [75.65, 16.30], [75.89, 16.33], [76.36, 16.22], [76.95, 16.35], [77.33, 16.39], [77.60, 16.25], [78.10, 16.05]]},
    {"id": "bhima", "name": "Bhima", "size": 2, "path": [[75.60, 17.80], [76.10, 17.40], [76.50, 17.20], [76.85, 16.95], [77.05, 16.75], [77.33, 16.39]]},
    {"id": "ghataprabha", "name": "Ghataprabha", "size": 1, "path": [[74.35, 16.00], [74.82, 16.17], [75.20, 16.20], [75.70, 16.25]]},
    {"id": "malaprabha", "name": "Malaprabha", "size": 1, "path": [[74.40, 15.65], [74.90, 15.75], [75.30, 15.95], [75.75, 16.10], [76.06, 16.20]]},
    {"id": "tungabhadra", "name": "Tungabhadra", "size": 3, "path": [[75.25, 13.42], [75.23, 13.69], [75.57, 13.93], [75.68, 13.97], [75.80, 14.51], [75.95, 14.90], [76.20, 15.18], [76.33, 15.27], [76.46, 15.33], [76.80, 15.55], [77.20, 15.85], [77.60, 15.92], [78.04, 15.85], [78.25, 16.00]]},
    {"id": "tunga", "name": "Tunga", "size": 1, "path": [[75.26, 13.24], [75.20, 13.45], [75.23, 13.69], [75.45, 13.85], [75.57, 13.93]]},
    {"id": "bhadra", "name": "Bhadra", "size": 1, "path": [[75.27, 13.22], [75.50, 13.35], [75.65, 13.52], [75.72, 13.78], [75.57, 13.93]]},
    {"id": "cauvery", "name": "Cauvery", "size": 3, "path": [[75.49, 12.39], [75.96, 12.46], [76.30, 12.45], [76.57, 12.42], [76.69, 12.42], [76.90, 12.21], [77.17, 12.29], [77.43, 12.27], [77.78, 12.12], [77.80, 11.80], [77.72, 11.34]]},
    {"id": "kabini", "name": "Kabini", "size": 1, "path": [[76.00, 11.75], [76.25, 11.95], [76.55, 12.10], [76.90, 12.21]]},
    {"id": "hemavathi", "name": "Hemavathi", "size": 1, "path": [[75.55, 13.15], [75.85, 12.95], [76.15, 12.85], [76.45, 12.65], [76.62, 12.45]]},
    {"id": "sharavathi", "name": "Sharavathi", "size": 1, "west": true, "path": [[75.10, 14.00], [74.95, 14.15], [74.81, 14.23], [74.60, 14.27], [74.47, 14.28]]},
    {"id": "mahadayi", "name": "Mahadayi", "size": 1, "west": true, "path": [[74.37, 15.52], [74.25, 15.50], [74.10, 15.45], [73.95, 15.42]]},
    {"id": "kali", "name": "Kali", "size": 1, "west": true, "path": [[74.45, 15.30], [74.55, 15.10], [74.30, 14.98], [74.12, 14.84]]},
    {"id": "netravati", "name": "Netravati", "size": 1, "west": true, "path": [[75.45, 13.05], [75.20, 12.85], [74.95, 12.87], [74.85, 12.85]]},
    {"id": "pennar", "name": "Pennar", "size": 1, "path": [[77.68, 13.38], [77.60, 13.80], [77.55, 14.30], [77.70, 14.70]]},
    {"id": "palar", "name": "Palar", "size": 1, "path": [[77.70, 13.36], [78.00, 13.10], [78.40, 12.95]]},
    {"id": "arkavathi", "name": "Arkavathi", "size": 1, "path": [[77.67, 13.36], [77.45, 13.10], [77.35, 12.75], [77.43, 12.28]]},
    {"id": "pinakini", "name": "Dakshina Pinakini", "size": 1, "path": [[77.70, 13.35], [77.85, 13.00], [78.00, 12.70]]}
  ]
};
