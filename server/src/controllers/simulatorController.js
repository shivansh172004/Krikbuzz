import { simulateNextDelivery } from "../simulator/matchSimulator.js";

export const simulateMatch = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await simulateNextDelivery(id);

    if (!result.success) {
      return res.status(result.status).json({
        message: result.message,
      });
    }

    return res.status(200).json({
      message: "Delivery simulated successfully",
      ball: result.ball,
    });
  } catch (error) {
    console.error("Manual simulation error:", error);

    return res.status(500).json({
      message: "Unable to simulate delivery",
    });
  }
};