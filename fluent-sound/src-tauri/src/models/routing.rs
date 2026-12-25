use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RouteRequest {
    pub exe_key: String,
    pub app_name: String,
    pub pids: Vec<u32>,
    /// Target playback endpoint id. Empty string = follow the Windows default.
    pub device_id: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct RouteResult {
    /// The OS accepted the assignment AND reading it back returned the same endpoint.
    pub confirmed: bool,
    /// The live stream was seen on the target endpoint (otherwise Windows applies it to the next stream).
    pub moved: bool,
    pub message: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SavedRoute {
    pub exe_key: String,
    pub app_name: String,
    pub device_id: String,
    pub device_name: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct RoutingCapability {
    pub supported: bool,
    pub detail: String,
}
