import React, { useState } from 'react';
import { RefreshCcw, TrendingUp, AlertTriangle, Info, ListChecks } from 'lucide-react';

// The API endpoint URL for your running Flask server
const API_URL = 'http://localhost:5000/predict_burn_rate';

// Define the 10 questions for the Mental Fatigue Assessment (1-5 scale)
const quizQuestions = [
    { id: 1, text: "I feel emotionally drained from my work." },
    { id: 2, text: "I feel physically exhausted after a workday." },
    { id: 3, text: "I find it hard to maintain focus on my tasks." },
    { id: 4, text: "I feel less productive and effective than usual." },
    { id: 5, text: "I feel cynical or detached about my job." },
    { id: 6, text: "I find it hard to relax or switch off after work." },
    { id: 7, text: "I am easily irritated or frustrated by colleagues or tasks." },
    { id: 8, text: "I have trouble sleeping due to work-related stress." },
    { id: 9, text: "I feel like I'm constantly running out of time to complete tasks." },
    { id: 10, text: "I doubt the value or significance of my contributions at work." },
];

// Initialize answers for 10 questions, starting with the lowest score (1)
const initialQuizAnswers = quizQuestions.map(() => 1);

// Define the structure for the initial non-quiz input data state
const initialFormData = {
    'Gender': 'Female',
    'Company Type': 'Service',
    'WFH Setup Available': 'Yes',
    'Designation': 1, // Represents levels 1 to 5
    'Resource Allocation': 1.0, // Represents scores 1.0 to 10.0
    // Mental Fatigue Score is now derived from the quiz
};

// Main functional component for the application
const App = () => {
    // State to hold user input data (non-quiz fields)
    const [formData, setFormData] = useState(initialFormData);
    // State to hold the quiz answers (1-5 score for each question)
    const [quizAnswers, setQuizAnswers] = useState(initialQuizAnswers);
    // State to hold the prediction result
    const [prediction, setPrediction] = useState(null);
    // State for loading status during API call
    const [loading, setLoading] = useState(false);
    // State for handling API errors
    const [error, setError] = useState(null);

    // --- Core Logic: Mental Fatigue Calculation (Updated to Exponential Impact Summation) ---
    
    // Function to calculate the Mental Fatigue Score (1.0 - 10.0) from the quiz
    const calculateFatigueScore = () => {
        if (quizAnswers.length === 0) return 1.0; 

        // --- Exponential Impact Summation Algorithm ---
        
        // 1. Calculate the Exponential Weighted Sum (W_exp): W_exp = SUM(Score_i ^ 2)
        // Scores (1, 2, 3, 4, 5) map to transformed values (1, 4, 9, 16, 25)
        const weightedSum = quizAnswers.reduce((acc, score) => acc + (score * score), 0);
        
        // 2. Define the min/max range for the Exponential Weighted Sum (W_exp)
        // Min W_exp (10 questions * 1^2) = 10
        // Max W_exp (10 questions * 5^2) = 250
        const minW = 10;
        const maxW = 250;
        const rangeW = maxW - minW; // 240

        // 3. Define the target model score range: 1.0 to 10.0
        const minModel = 1.0;
        const maxModel = 10.0;
        const rangeModel = maxModel - minModel; // 9

        // 4. Normalize W_exp to the target 1.0-10.0 range:
        // Score = ((W_exp - minW) / rangeW) * rangeModel + minModel
        let normalizedScore = ((weightedSum - minW) / rangeW) * rangeModel + minModel;

        // Ensure the score is capped within the expected range (1.0 to 10.0) 
        return Math.max(1.0, Math.min(10.0, normalizedScore)).toFixed(1);
    };

    // --- Utility Functions ---

    // Handles changes in form inputs (non-quiz fields)
    const handleChange = (e) => {
        const { name, value } = e.target;
        
        let processedValue;
        if (name === 'Designation') {
            // Designation is an integer (1-5)
            processedValue = parseInt(value, 10);
        } else if (name === 'Resource Allocation') {
            // Allocation is float (1.0-10.0)
            processedValue = parseFloat(value);
        } else {
            // Categorical values remain strings
            processedValue = value;
        }

        setFormData(prevData => ({
            ...prevData,
            [name]: isNaN(processedValue) ? value : processedValue,
        }));
        // Reset prediction and error on new input
        setPrediction(null);
        setError(null);
    };

    // Handles changes in the quiz answers
    const handleQuizChange = (index, score) => {
        const newAnswers = [...quizAnswers];
        newAnswers[index] = parseInt(score, 10);
        setQuizAnswers(newAnswers);
        // Reset prediction and error on new input
        setPrediction(null);
        setError(null);
    };

    // Resets all form and state variables
    const handleReset = () => {
        setFormData(initialFormData);
        setQuizAnswers(initialQuizAnswers);
        setPrediction(null);
        setError(null);
        setLoading(false);
    };

    // --- Prediction Logic ---

    // Sends the request to the Flask API
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setPrediction(null);

        // Calculate the Mental Fatigue Score right before submission using the new algorithm
        const calculatedFatigueScore = calculateFatigueScore();

        // Sanitize data types for the API payload before sending
        const payload = {
            ...formData,
            'Designation': parseInt(formData.Designation),
            'Resource Allocation': parseFloat(formData['Resource Allocation']),
            // Use the calculated score for the model input
            'Mental Fatigue Score': parseFloat(calculatedFatigueScore), 
        };

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                let errorDetails = `HTTP error! Status: ${response.status}.`;
                try {
                    const result = await response.json();
                    errorDetails = result.error || errorDetails;
                } catch (jsonError) {
                    errorDetails = `${errorDetails} Could not parse JSON error message.`;
                }
                throw new Error(errorDetails);
            }

            const result = await response.json();

            if (result.prediction_status === 'Failure') {
                throw new Error(result.error || 'Prediction failed. Check server logs.');
            }

            // Successfully received prediction
            setPrediction(result.predicted_burn_rate_percentage);

        } catch (err) {
            console.error('API Error:', err);
            setError(`Connection Error: ${err.message}. Ensure your Flask server is running at ${API_URL}`);
        } finally {
            setLoading(false);
        }
    };

    // --- Render Components ---

    // Renders the input fields for the form (for non-quiz inputs)
    const renderInput = (label, name, type, rangeText, options = []) => {
        const isFloat = type === 'float';

        return (
            <div key={name} className="flex flex-col space-y-1">
                <label htmlFor={name} className="text-sm font-medium text-gray-700 flex items-center justify-between">
                    {label}
                    <span className="text-xs text-indigo-500 font-normal flex items-center space-x-1" title={rangeText}>
                        <Info className="w-3 h-3"/>
                        <span>{rangeText}</span>
                    </span>
                </label>
                {type === 'select' ? (
                    <select
                        id={name}
                        name={name}
                        value={formData[name]}
                        onChange={handleChange}
                        className="p-3 border border-gray-300 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 transition duration-150 shadow-sm appearance-none bg-white pr-8"
                    >
                        {options.map(option => (
                            <option key={option} value={option}>{option}</option>
                        ))}
                    </select>
                ) : (
                    <input
                        id={name}
                        name={name}
                        type="number"
                        step={isFloat ? '0.1' : '1'}
                        min={isFloat ? '1.0' : '1'}
                        max={isFloat ? '10.0' : '5'}
                        value={formData[name]}
                        onChange={handleChange}
                        className="p-3 border border-gray-300 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 transition duration-150 shadow-sm"
                        required
                    />
                )}
            </div>
        );
    };

    // Renders the 10-question mental fatigue quiz
    const renderQuiz = () => {
        const scale = {
            1: 'Never',
            2: 'Rarely',
            3: 'Sometimes',
            4: 'Often',
            5: 'Always',
        };

        return (
            <div className="space-y-4 p-4 border border-indigo-200 rounded-xl bg-indigo-50 shadow-inner">
                <h2 className="text-xl font-bold text-gray-800 flex items-center space-x-2 border-b border-indigo-300 pb-3">
                    <ListChecks className="w-6 h-6 text-indigo-600"/>
                    <span>Mental Fatigue Assessment</span>
                </h2>
                <p className="text-sm text-gray-600">
                    Rate how frequently you experience these feelings related to work (1=Never/Low, 5=Always/High).
                </p>
                {quizQuestions.map((q, index) => (
                    <div key={q.id} className="flex flex-col space-y-2 p-3 bg-white rounded-lg border border-gray-100 shadow-sm">
                        <label className="text-sm font-medium text-gray-700">
                            {index + 1}. {q.text}
                        </label>
                        <div className="flex justify-between items-center mt-1">
                            {[1, 2, 3, 4, 5].map(score => (
                                <button
                                    type="button"
                                    key={score}
                                    onClick={() => handleQuizChange(index, score)}
                                    className={`w-1/5 text-center py-2.5 rounded-lg transition duration-150 text-xs sm:text-sm font-medium
                                        ${quizAnswers[index] === score 
                                            ? 'bg-indigo-600 text-white shadow-lg ring-2 ring-indigo-400' 
                                            : 'bg-gray-100 text-gray-600 hover:bg-indigo-100 hover:text-indigo-700'}`
                                    }
                                    title={scale[score]}
                                >
                                    {score}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
                <div className="pt-2 text-right text-base font-bold text-gray-700">
                    Calculated Fatigue Score: <span className="text-indigo-600">{calculateFatigueScore()} / 10.0</span>
                </div>
            </div>
        );
    };

    // Determines the visual card style based on the burnout risk
    const getPredictionCard = () => {
        if (prediction === null) return null;

        let risk = 'Low Risk';
        let color = 'bg-green-500/10 text-green-800 border-green-500';
        let advice = 'Current factors indicate low burnout. Maintain a healthy work-life balance.';

        if (prediction > 35 && prediction <= 60) {
            risk = 'Moderate Risk';
            color = 'bg-yellow-500/10 text-yellow-800 border-yellow-500';
            advice = 'Monitor stress factors. Take regular breaks and ensure sufficient resource allocation.';
        } else if (prediction > 60) {
            risk = 'High Risk';
            color = 'bg-red-500/10 text-red-800 border-red-500';
            advice = 'Immediate action needed! Review workload and mental health support immediately to mitigate risk.';
        }

        return (
            <div className={`p-6 mt-8 border-2 rounded-2xl shadow-xl ${color} flex flex-col space-y-4`}>
                <h3 className="text-xl font-bold flex items-center space-x-2 text-gray-800">
                    <TrendingUp className="w-6 h-6 text-indigo-600" />
                    <span>Burnout Prediction</span>
                </h3>
                <div className="text-7xl font-extrabold text-center py-4 bg-white/70 p-4 rounded-xl shadow-inner">
                    <span className="text-gray-900">{prediction.toFixed(2)}</span><span className="text-3xl font-normal">%</span>
                </div>
                <div className="text-center">
                    <span className={`px-4 py-2 rounded-full font-semibold text-white shadow-lg 
                        ${risk === 'Low Risk' ? 'bg-green-600' : risk === 'Moderate Risk' ? 'bg-yellow-600' : 'bg-red-600'} transition duration-500`}>
                        {risk}
                    </span>
                </div>
                <p className="text-sm italic pt-2 text-gray-700">{advice}</p>
            </div>
        );
    };

    // --- Main Component Structure ---
    return (
        <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4 font-sans">
            <div className="w-full max-w-2xl bg-white p-8 rounded-3xl shadow-2xl border-t-8 border-indigo-600 transform hover:shadow-3xl transition duration-500">
                <header className="text-center mb-8">
                    <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">
                        Employee Burn Rate Predictor
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Input key employment factors and complete the assessment to estimate burnout risk (0-100%).
                    </p>
                </header>

                <form onSubmit={handleSubmit} className="space-y-8">
                    {/* Section 1: Core Factors */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 border border-gray-200 rounded-xl">
                        {renderInput('Gender', 'Gender', 'select', 'Categorical', ['Female', 'Male'])}
                        {renderInput('Company Type', 'Company Type', 'select', 'Categorical', ['Service', 'Product'])}
                        {renderInput('WFH Setup Available', 'WFH Setup Available', 'select', 'Categorical', ['Yes', 'No'])}
                        {renderInput('Designation', 'Designation', 'number', '1 (Entry) to 5 (Senior)')}
                        {/* Resource Allocation is now full-width below the 4 fields */}
                        <div className="sm:col-span-2">
                           {renderInput('Resource Allocation', 'Resource Allocation', 'float', '1.0 (Low) to 10.0 (High)')}
                        </div>
                    </div>

                    {/* Section 2: Mental Fatigue Quiz */}
                    {renderQuiz()}
                    
                    {/* Action Buttons */}
                    <div className="flex space-x-4 pt-4">
                        <button
                            type="submit"
                            className={`w-full flex items-center justify-center space-x-2 py-3 px-4 border border-transparent text-sm font-medium rounded-xl text-white shadow-xl transition duration-300 ease-in-out 
                            ${loading ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-indigo-500 focus:ring-offset-white'}`}
                            disabled={loading}
                        >
                            {loading ? (
                                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            ) : (
                                <TrendingUp className="w-5 h-5" />
                            )}
                            {loading ? 'Predicting...' : 'Predict Burn Rate'}
                        </button>
                        <button
                            type="button"
                            onClick={handleReset}
                            className="flex items-center space-x-2 py-3 px-4 border border-gray-300 text-sm font-medium rounded-xl text-gray-700 bg-white hover:bg-gray-50 shadow-md transition duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                        >
                            <RefreshCcw className="w-4 h-4" />
                            <span>Reset</span>
                        </button>
                    </div>
                </form>

                {/* Error Display */}
                {error && (
                    <div className="mt-6 p-4 rounded-xl bg-red-100 border border-red-400 text-red-800 flex items-start space-x-3 shadow-md">
                        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
                        <span className="text-sm font-medium">{error}</span>
                    </div>
                )}

                {/* Prediction Result Card */}
                {getPredictionCard()}
            </div>
        </div>
    );
};

export default App;
