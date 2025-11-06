import flask
from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
import pandas as pd
import numpy as np

# --- 1. Initialize Flask App and CORS ---
app = Flask(__name__)
# Apply CORS to the app, allowing requests from any origin during development
CORS(app) 

# --- 2. Load Trained Assets ---
MODEL_PATH = 'burn_rate_gbr_model.pkl'
PREPROCESSOR_PATH = 'burn_rate_preprocessor.pkl'

try:
    model = joblib.load(MODEL_PATH)
    preprocessor = joblib.load(PREPROCESSOR_PATH)
    print(f"Models loaded successfully: {MODEL_PATH} and {PREPROCESSOR_PATH}")
except FileNotFoundError:
    print("-" * 50)
    print(f"FATAL ERROR: Model files not found. Ensure '{MODEL_PATH}' and '{PREPROCESSOR_PATH}' are in the same directory as 'api_server.py'.")
    print("-" * 50)
    model = None
    preprocessor = None

# --- 3. Prediction Endpoint ---

@app.route('/predict_burn_rate', methods=['POST'])
def predict():
    if not model or not preprocessor:
        return jsonify({"error": "Model assets not loaded on server startup."}), 500

    try:
        data = request.get_json(force=True)
        expected_features = [
            'Gender', 
            'Company Type', 
            'WFH Setup Available', 
            'Designation', 
            'Resource Allocation', 
            'Mental Fatigue Score'
        ]
        
        input_data = pd.DataFrame([data], columns=expected_features)
        
        processed_data = preprocessor.transform(input_data)
        
        prediction_burn_rate = model.predict(processed_data)[0]
        
        burn_rate_percentage = round(prediction_burn_rate * 100, 2)
        
        burn_rate_percentage = max(0.0, min(100.0, burn_rate_percentage))

        return jsonify({
            'predicted_burn_rate_percentage': burn_rate_percentage,
            'prediction_status': 'Success'
        })
        
    except Exception as e:
        print(f"Prediction processing error: {e}")
        return jsonify({"error": str(e), "prediction_status": "Failure"}), 400

# --- 4. Running the App ---
if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
