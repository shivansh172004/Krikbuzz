
// import { useEffect, useState } from "react";
// import api from "../services/api";

// export default function usePredictions(matchId = "demo", match = null) {
//   const [leaderboard, setLeaderboard] = useState([]);
//   const [selectedBucket, setSelectedBucket] = useState("");
//   const [myPrediction, setMyPrediction] = useState(null);

//   const [submitting, setSubmitting] = useState(false);
//   const [error, setError] = useState("");
//   const [success, setSuccess] = useState("");

//   const predictionOver = match?.prediction_over
//     ? Number(match.prediction_over)
//     : null;

//   // Fetch leaderboard periodically.
//   useEffect(() => {
//     let active = true;

//     const loadLeaderboard = async () => {
//       try {
//         const response = await api.get(
//           `/matches/${matchId}/leaderboard`
//         );

//         if (active) {
//           setLeaderboard(response.data.leaderboard || []);
//         }
//       } catch (err) {
//         console.error("Leaderboard error:", err);
//       }
//     };

//     loadLeaderboard();

//     const interval = setInterval(loadLeaderboard, 5000);

//     return () => {
//       active = false;
//       clearInterval(interval);
//     };
//   }, [matchId]);

//   // Restore the user's prediction for the currently open over.
//   useEffect(() => {
//     let active = true;

//     const loadMyPrediction = async () => {
//       if (!match || !predictionOver) return;

//       try {
//         const response = await api.get(
//           `/matches/${matchId}/predictions/me`
//         );

//         if (active) {
//           setMyPrediction(response.data.prediction || null);
//           setSuccess("");
//           setError("");
//           setSelectedBucket("");
//         }
//       } catch (err) {
//         console.error("My prediction error:", err);

//         if (active) {
//           setError("Unable to load your existing prediction.");
//         }
//       }
//     };

//     loadMyPrediction();

//     return () => {
//       active = false;
//     };
//   }, [
//     matchId,
//     match?.cycle_number,
//     match?.current_innings,
//     predictionOver,
//     match,
//   ]);

//   // Submit a prediction.
//   const submitPrediction = async () => {
//     if (!match || !selectedBucket || !predictionOver) {
//       setError("Please select a prediction first.");
//       return false;
//     }

//     setSubmitting(true);
//     setError("");
//     setSuccess("");

//     try {
//       const response = await api.post(
//         `/matches/${matchId}/predictions`,
//         {
//           innings: Number(match.current_innings),
//           over: predictionOver,
//           bucket: selectedBucket,
//         }
//       );

//       setMyPrediction(response.data.prediction);
//       setSuccess("Your prediction was submitted successfully!");
//       setSelectedBucket("");

//       const leaderboardResponse = await api.get(
//         `/matches/${matchId}/leaderboard`
//       );

//       setLeaderboard(
//         leaderboardResponse.data.leaderboard || []
//       );

//       return true;
//     } catch (err) {
//       console.error("Prediction submission error:", err);

//       setError(
//         err.response?.data?.message ||
//         "Unable to submit prediction. Please try again."
//       );

//       return false;
//     } finally {
//       setSubmitting(false);
//     }
//   };

//   return {
//     leaderboard,
//     selectedBucket,
//     setSelectedBucket,
//     myPrediction,
//     predictionOver,
//     submitting,
//     error,
//     success,
//     submitPrediction,
//   };
// }


// import { useEffect, useState } from "react";
// import api from "../services/api";

// export default function usePredictions(matchId = "demo", match = null) {
//   const [leaderboard, setLeaderboard] = useState([]);
//   const [selectedBucket, setSelectedBucket] = useState("");
//   const [myPrediction, setMyPrediction] = useState(null);

//   const [submitting, setSubmitting] = useState(false);
//   const [error, setError] = useState("");
//   const [success, setSuccess] = useState("");

//   const predictionOver = match?.prediction_over
//     ? Number(match.prediction_over)
//     : null;

//   // Fetch leaderboard periodically.
//   useEffect(() => {
//     let active = true;

//     const loadLeaderboard = async () => {
//       try {
//         const response = await api.get(
//           `/matches/${matchId}/leaderboard`
//         );

//         if (active) {
//           setLeaderboard(response.data.leaderboard || []);
//         }
//       } catch (err) {
//         console.error("Leaderboard error:", err);
//       }
//     };

//     loadLeaderboard();

//     const interval = setInterval(loadLeaderboard, 5000);

//     return () => {
//       active = false;
//       clearInterval(interval);
//     };
//   }, [matchId]);

//   // Restore the user's prediction for the currently open over.
//   useEffect(() => {
//     let active = true;

//     const loadMyPrediction = async () => {
//       if (!predictionOver) return;

//       try {
//         const response = await api.get(
//           `/matches/${matchId}/predictions/me`
//         );

//         if (active) {
//           setMyPrediction(response.data.prediction || null);
//           setSuccess("");
//           setError("");
//           setSelectedBucket("");
//         }
//       } catch (err) {
//         console.error("My prediction error:", err);

//         if (active) {
//           setError("Unable to load your existing prediction.");
//         }
//       }
//     };

//     loadMyPrediction();

//     return () => {
//       active = false;
//     };
//   }, [
//     matchId,
//     match?.cycle_number,
//     match?.current_innings,
//     predictionOver,
//   ]);

//   // Submit a prediction.
//   const submitPrediction = async () => {
//     if (!match || !selectedBucket || !predictionOver) {
//       setError("Please select a prediction first.");
//       return false;
//     }

//     setSubmitting(true);
//     setError("");
//     setSuccess("");

//     try {
//       const response = await api.post(
//         `/matches/${matchId}/predictions`,
//         {
//           innings: Number(match.current_innings),
//           over: predictionOver,
//           bucket: selectedBucket,
//         }
//       );

//       setMyPrediction(response.data.prediction);
//       setSuccess("Your prediction was submitted successfully!");
//       setSelectedBucket("");

//       const leaderboardResponse = await api.get(
//         `/matches/${matchId}/leaderboard`
//       );

//       setLeaderboard(
//         leaderboardResponse.data.leaderboard || []
//       );

//       return true;
//     } catch (err) {
//       console.error("Prediction submission error:", err);

//       setError(
//         err.response?.data?.message ||
//         "Unable to submit prediction. Please try again."
//       );

//       return false;
//     } finally {
//       setSubmitting(false);
//     }
//   };

//   return {
//     leaderboard,
//     selectedBucket,
//     setSelectedBucket,
//     myPrediction,
//     predictionOver,
//     submitting,
//     error,
//     success,
//     submitPrediction,
//   };
// }

import { useEffect, useState } from "react";
import api from "../services/api";

export default function usePredictions(matchId = "demo", match = null) {
  const [leaderboard, setLeaderboard] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState("");
  const [myPrediction, setMyPrediction] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const predictionOver = match?.prediction_over
    ? Number(match.prediction_over)
    : null;

  // Fetch leaderboard periodically.
  useEffect(() => {
    let active = true;

    const loadLeaderboard = async () => {
      try {
        const response = await api.get(
          `/matches/${matchId}/leaderboard`
        );

        if (active) {
          setLeaderboard(response.data.leaderboard || []);
        }
      } catch (err) {
        console.error("Leaderboard error:", err);
      }
    };

    loadLeaderboard();

    const interval = setInterval(loadLeaderboard, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [matchId]);

  // Restore the user's prediction for the currently open over.
  useEffect(() => {
    let active = true;

    const loadMyPrediction = async () => {
      if (!predictionOver) return;

      try {
        const response = await api.get(
          `/matches/${matchId}/predictions/me`
        );

        if (active) {
          setMyPrediction(response.data.prediction || null);
          setSuccess("");
          setError("");
          setSelectedBucket("");
        }
      } catch (err) {
        console.error("My prediction error:", err);

        if (active) {
          setError("Unable to load your existing prediction.");
        }
      }
    };

    loadMyPrediction();

    return () => {
      active = false;
    };
  }, [
    matchId,
    match?.cycle_number,
    match?.current_innings,
    predictionOver,
  ]);

  // Submit a prediction.
  const submitPrediction = async () => {
    if (!match || !selectedBucket || !predictionOver) {
      setError("Please select a prediction first.");
      return false;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await api.post(
        `/matches/${matchId}/predictions`,
        {
          innings: Number(match.current_innings),
          over: predictionOver,
          bucket: selectedBucket,
        }
      );

      setMyPrediction(response.data.prediction);
      setSuccess("Your prediction was submitted successfully!");
      setSelectedBucket("");

      const leaderboardResponse = await api.get(
        `/matches/${matchId}/leaderboard`
      );

      setLeaderboard(
        leaderboardResponse.data.leaderboard || []
      );

      return true;
    } catch (err) {
      console.error("Prediction submission error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to submit prediction. Please try again."
      );

      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return {
    leaderboard,
    selectedBucket,
    setSelectedBucket,
    myPrediction,
    predictionOver,
    submitting,
    error,
    success,
    submitPrediction,
  };
}
