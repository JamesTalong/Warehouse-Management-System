import React, { useCallback, useEffect, useState } from "react";
import { domain } from "../../../security";
import axios from "axios";
import { toast } from "react-toastify";
import { PRICE_TYPES } from "./Constant";

const useInventoryData = () => {
  const [pricelists, setPricelists] = useState([]);
  const [filteredPricelists, setFilteredPricelists] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [locations, setLocations] = useState(["All"]);
  const [priceType, setPriceType] = useState(PRICE_TYPES.vatEx.key);

  // NEW: Added Trade Status state
  const [tradeStatus, setTradeStatus] = useState("All");

  const fetchPricelists = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(`${domain}/api/products/pos-pricelist`);

      const formattedPricelists = response.data.map((item) => ({
        ...item,
        product: item.productName,
        location: item.locationName,
        unsoldCount: item.stockCount || 0,
        brand: item.brandName || "",
        itemCode: item.itemCode || "",
        barCode: item.barCode || "",
        minStock: item.minStock || 0,
        maxStock: item.maxStock || 0,
        nonTrade: item.nonTrade || false, // NEW: Map nonTrade field
      }));

      setPricelists(formattedPricelists);

      const uniqueLocations = [
        "All",
        ...new Set(
          formattedPricelists.map((item) => item.location).filter(Boolean),
        ),
      ];
      setLocations(uniqueLocations);
    } catch (error) {
      console.error("Failed to fetch products:", error);
      toast.error("Failed to fetch products. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPricelists();
  }, [fetchPricelists]);

  useEffect(() => {
    let filtered = [...pricelists];

    if (selectedLocation !== "All") {
      filtered = filtered.filter(
        (pricelist) => pricelist.location === selectedLocation,
      );
    }

    // NEW: Apply trade filtering to the hook's filtered list
    if (tradeStatus === "Trade") {
      filtered = filtered.filter((pricelist) => pricelist.nonTrade === false);
    } else if (tradeStatus === "Non-Trade") {
      filtered = filtered.filter((pricelist) => pricelist.nonTrade === true);
    }

    if (searchQuery) {
      const lowercasedQuery = searchQuery.toLowerCase();
      filtered = filtered.filter((pricelist) =>
        ["product", "location", "brand", "itemCode", "barCode"].some((key) => {
          const value = pricelist[key];
          if (typeof value === "string") {
            return value.toLowerCase().includes(lowercasedQuery);
          }
          if (
            key === "brand" &&
            typeof value === "object" &&
            value?.brandName
          ) {
            return value.brandName.toLowerCase().includes(lowercasedQuery);
          }
          return false;
        }),
      );
    }
    setFilteredPricelists(filtered);
  }, [searchQuery, selectedLocation, pricelists, tradeStatus]); // NEW: Added tradeStatus dependency

  return {
    pricelists,
    filteredPricelists,
    isLoading,
    searchQuery,
    setSearchQuery,
    selectedLocation,
    setSelectedLocation,
    locations,
    priceType,
    setPriceType,
    tradeStatus, // NEW: Export tradeStatus
    setTradeStatus, // NEW: Export setTradeStatus
    refreshData: fetchPricelists,
  };
};

export default useInventoryData;
