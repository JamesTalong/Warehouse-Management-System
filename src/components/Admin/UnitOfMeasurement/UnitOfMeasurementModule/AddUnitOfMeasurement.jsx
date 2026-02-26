import React, { useState, useEffect } from "react";
import Loader from "../../../loader/Loader";
import { toast } from "react-toastify";
import axios from "axios";
import { domain } from "../../../../security";
import { useSelector } from "react-redux";
import { selectUserID } from "../../../../redux/IchthusSlice";

const AddUnitOfMeasurement = ({ onClose, refreshData, unitToEdit }) => {
  const currentUserID = useSelector(selectUserID); // ✅ Internal Redux, no prop

  const [formData, setFormData] = useState({
    code: "",
    unitName: "",
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (unitToEdit) {
      setFormData({
        code: unitToEdit.code || "",
        unitName: unitToEdit.unitName || "",
      });
    } else {
      setFormData({ code: "", unitName: "" });
    }
  }, [unitToEdit]);

  const handleInputChange = (e) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const apiUrl = `${domain}/api/UnitOfMeasurements`;

    const payload = {
      Code: formData.code,
      UnitName: formData.unitName,
      UserID: currentUserID, // ✅ int directly, no String() wrapper
    };

    try {
      if (unitToEdit) {
        const id = unitToEdit.id || unitToEdit.Id;
        await axios.put(`${apiUrl}/${id}`, payload);
        toast.success("Unit of Measurement updated successfully");
      } else {
        await axios.post(apiUrl, payload);
        toast.success("Unit of Measurement added successfully");
      }
      refreshData();
      onClose();
    } catch (error) {
      console.error("Validation Error Details:", error.response?.data?.errors);
      const serverMessage =
        error.response?.data?.title || "Check required fields";
      toast.error(`Error: ${serverMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6">
      {isLoading && <Loader />}
      <div className="relative w-full">
        <button
          onClick={onClose}
          className="absolute -top-2 -right-2 p-2 text-gray-500 hover:text-gray-700"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>

        <h2 className="text-2xl mb-6 font-bold text-gray-800">
          {unitToEdit ? "Edit Unit of Measurement" : "Add Unit of Measurement"}
        </h2>

        <form onSubmit={handleFormSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="code"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Code
            </label>
            <input
              id="code"
              type="text"
              required
              placeholder="e.g., PCS, KG, BOX"
              className="border border-gray-300 rounded-md py-2 px-3 w-full focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              value={formData.code}
              onChange={handleInputChange}
            />
          </div>

          <div>
            <label
              htmlFor="unitName"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Unit Name
            </label>
            <input
              id="unitName"
              type="text"
              required
              placeholder="e.g., Pieces, Kilogram, Box"
              className="border border-gray-300 rounded-md py-2 px-3 w-full focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              value={formData.unitName}
              onChange={handleInputChange}
            />
          </div>

          <button
            type="submit"
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-lg shadow transition-colors"
          >
            {unitToEdit ? "Update Unit" : "Add Unit"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AddUnitOfMeasurement;
