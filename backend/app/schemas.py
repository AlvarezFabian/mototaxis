from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class DriverBase(BaseModel):
    name: str = Field(..., description="Nombre completo del conductor")
    phone: str = Field(..., description="Numero celular para contacto WhatsApp")
    vehicle: str = Field("moto", description="'moto' o 'motocarro'")
    vehicleModel: Optional[str] = Field("Estandar", description="Marca y modelo del vehiculo")
    plate: str = Field(..., description="Placa oficial del vehiculo")
    baseBarrio: str = Field(..., description="Barrio de acopio o residencia en Sabanalarga")


class DriverCreate(DriverBase):
    pass


class DriverResponse(DriverBase):
    id: int
    status: str = "disponible"
    isOnline: bool = True
    rating: float = 5.0
    tripsCount: int = 0
    intermunicipal: bool = True
    services: List[str] = []


class OrderCreate(BaseModel):
    serviceType: str = Field("Carrera urbana", description="Tipo de servicio")
    clientName: str = Field(..., description="Nombre del solicitante")
    clientPhone: str = Field(..., description="Telefono celular para WhatsApp")
    origin: str = Field(..., description="Origen o punto de recogida")
    destination: str = Field(..., description="Destino final o entrega")
    details: str = Field("", description="Notas, productos o pasajeros")
    payment: str = Field("Efectivo en mano", description="Forma de pago acordada")
    habeasDataAccepted: bool = Field(True, description="Consentimiento de Ley 1581 de 2012")


class OrderPublicResponse(BaseModel):
    id: str
    serviceType: str
    clientName: str
    maskedPhone: str = "300*******"
    origin: str
    destination: str
    details: str
    payment: str
    createdAt: str
    status: str
    applicantsCount: int
    hasApplied: bool = False


class OrderDetailResponse(BaseModel):
    id: str
    serviceType: str
    clientName: str
    clientPhone: str
    origin: str
    destination: str
    details: str
    payment: str
    createdAt: str
    status: str
    applicantsCount: int


class ClientOrderProposalItem(BaseModel):
    id: int
    driverId: Optional[int] = None
    driverName: str
    driverPlate: str
    driverPhone: Optional[str] = None
    vehicle: Optional[str] = "moto"
    vehicleModel: Optional[str] = None
    rating: float = 5.0
    baseBarrio: Optional[str] = None
    proposedPrice: str
    estimatedTime: str
    createdAt: Optional[datetime] = None


class ClientOrderWithProposals(BaseModel):
    id: str
    serviceType: str
    clientName: str
    clientPhone: str
    origin: str
    destination: str
    details: str
    payment: str
    status: str
    applicantsCount: int
    createdAt: str
    proposals: List[ClientOrderProposalItem] = []


class ProposalCreate(BaseModel):
    price: Optional[str] = Field("A convenir", description="Tarifa propuesta en COP")
    time: str = Field("5 minutos", description="Tiempo estimado de llegada")
    driverName: str = Field("Carlos Mario Ruiz", description="Nombre del conductor que se postula")
    driverPlate: str = Field("KJL-88F", description="Placa de la moto")


class ProposalResponse(BaseModel):
    success: bool
    orderId: str
    clientName: str
    unmaskedClientPhone: str
    priceProposed: str
    estimatedTime: str
    whatsappUrl: str
    messageText: str


class UserRegisterRequest(BaseModel):
    fullName: str
    phone: str
    email: Optional[str] = None
    password: str
    role: str
    vehicle: Optional[str] = "moto"
    vehicleModel: Optional[str] = None
    plate: Optional[str] = None
    baseBarrio: Optional[str] = None


class UserLoginRequest(BaseModel):
    identifier: str
    password: str


class AuthenticatedUserResponse(BaseModel):
    id: int
    fullName: str
    phone: str
    email: Optional[str] = None
    role: str
    plate: Optional[str] = None
    vehicle: Optional[str] = None
    vehicleModel: Optional[str] = None
    baseBarrio: Optional[str] = None
    isOnline: Optional[bool] = None


class AuthTokenResponse(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    user: AuthenticatedUserResponse


class UserProfileUpdateRequest(BaseModel):
    fullName: str
    phone: str
    email: Optional[str] = None
    vehicle: Optional[str] = None
    vehicleModel: Optional[str] = None
    plate: Optional[str] = None
    baseBarrio: Optional[str] = None


class DriverStatusUpdateRequest(BaseModel):
    isOnline: bool = Field(..., description="Indica si el conductor esta conectado para recibir solicitudes")


class DriverStatusResponse(BaseModel):
    driverId: int
    isOnline: bool
    status: str