import json
import os
import random
import urllib.parse
from typing import List, Optional
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .auth import (
    create_access_token,
    get_current_user,
    hash_password,
    require_role,
    verify_password,
)
from .database import get_db
from .models import Driver, Order, Proposal, User
from .schemas import (
    AuthenticatedUserResponse,
    AuthTokenResponse,
    ClientOrderProposalItem,
    ClientOrderWithProposals,
    DriverCreate,
    DriverResponse,
    DriverStatusResponse,
    DriverStatusUpdateRequest,
    OrderCreate,
    OrderPublicResponse,
    ProposalCreate,
    ProposalResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserProfileUpdateRequest,
)

load_dotenv()

app = FastAPI(
    title="MotoRed Sabanalarga API",
    description="API REST para transporte local, mandados y encomiendas en Sabanalarga, Atlantico.",
    version="2.2.0",
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*")
origins = [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]
if not origins:
    origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if "*" not in origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _normalize_phone_digits(phone: Optional[str]) -> str:
    return "".join(filter(str.isdigit, phone or ""))


def _phones_belong_to_same_user(user_phone: Optional[str], order_phone: Optional[str]) -> bool:
    user_digits = _normalize_phone_digits(user_phone)
    order_digits = _normalize_phone_digits(order_phone)
    if not user_digits or not order_digits:
        return False
    return (
        user_digits == order_digits
        or (len(user_digits) >= 7 and order_digits.endswith(user_digits))
        or (len(order_digits) >= 7 and user_digits.endswith(order_digits))
    )


def format_driver(driver: Driver) -> dict:
    return {
        "id": driver.id,
        "name": driver.name,
        "phone": driver.phone,
        "vehicle": driver.vehicle,
        "vehicleModel": driver.vehicle_model,
        "plate": driver.plate,
        "baseBarrio": driver.base_barrio,
        "status": driver.status,
        "isOnline": bool(driver.is_online),
        "rating": driver.rating,
        "tripsCount": driver.trips_count,
        "intermunicipal": driver.intermunicipal,
        "services": json.loads(driver.services) if driver.services else [],
    }


def format_public_order(
    order: Order,
    current_user_id: Optional[int] = None,
    db: Optional[Session] = None,
) -> dict:
    clean_phone = _normalize_phone_digits(order.client_phone)
    if len(clean_phone) > 3:
        masked_phone = f"{clean_phone[:3]}{'*' * (len(clean_phone) - 3)}"
    elif clean_phone:
        masked_phone = f"{clean_phone}*******"
    else:
        masked_phone = "300*******"

    has_applied = False
    if current_user_id and db:
        filters = []
        driver = db.query(Driver).filter(Driver.user_id == current_user_id).first()
        if driver:
            filters.append(Proposal.driver_id == driver.id)
            if driver.plate:
                filters.append(Proposal.driver_plate == driver.plate.upper().strip())

        user_record = db.query(User).filter(User.id == current_user_id).first()
        if user_record and user_record.full_name:
            filters.append(Proposal.driver_name == user_record.full_name)

        if filters:
            applied = (
                db.query(Proposal)
                .filter(Proposal.order_id == order.id, or_(*filters))
                .first()
            )
            has_applied = applied is not None

    created_str = order.created_at.strftime("%d/%m %I:%M %p") if order.created_at else "Reciente"
    return {
        "id": order.id,
        "serviceType": order.service_type,
        "clientName": order.client_name,
        "maskedPhone": masked_phone,
        "origin": order.origin,
        "destination": order.destination,
        "details": order.details,
        "payment": order.payment,
        "createdAt": created_str,
        "status": order.status,
        "applicantsCount": order.applicants_count,
        "hasApplied": has_applied,
    }


def build_user_profile(user: User, db: Session) -> dict:
    profile = {
        "id": user.id,
        "fullName": user.full_name,
        "phone": user.phone,
        "email": user.email,
        "role": user.role,
        "plate": None,
        "vehicle": None,
        "vehicleModel": None,
        "baseBarrio": None,
        "isOnline": None,
    }

    if user.role != "driver":
        return profile

    driver = db.query(Driver).filter(Driver.user_id == user.id).first()
    if driver:
        profile["plate"] = driver.plate
        profile["vehicle"] = driver.vehicle
        profile["vehicleModel"] = driver.vehicle_model
        profile["baseBarrio"] = driver.base_barrio
        profile["isOnline"] = bool(driver.is_online)

    return profile


@app.put("/api/auth/profile", response_model=AuthenticatedUserResponse, tags=["Autenticacion"])
def update_user_profile(
    payload: UserProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_phone = payload.phone.strip()
    clean_email = (
        payload.email.strip().lower()
        if payload.email and payload.email.strip()
        else None
    )

    phone_in_use = (
        db.query(User)
        .filter(User.phone == clean_phone, User.id != current_user.id)
        .first()
    )
    if phone_in_use:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ese numero de telefono ya esta registrado en otra cuenta.",
        )

    if clean_email:
        email_in_use = (
            db.query(User)
            .filter(User.email == clean_email, User.id != current_user.id)
            .first()
        )
        if email_in_use:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ese correo electronico ya esta registrado en otra cuenta.",
            )

    current_user.full_name = payload.fullName.strip()
    current_user.phone = clean_phone
    current_user.email = clean_email

    if current_user.role == "driver":
        driver = db.query(Driver).filter(Driver.user_id == current_user.id).first()
        if driver:
            vehicle_type = payload.vehicle or driver.vehicle
            is_moto = vehicle_type == "moto"
            services_list = (
                ["Carrera urbana", "Mandado de compra", "Encomienda intermunicipal"]
                if is_moto
                else ["Carrera urbana", "Mandado de compra"]
            )

            driver.name = current_user.full_name
            driver.phone = current_user.phone
            driver.vehicle = vehicle_type
            driver.vehicle_model = (
                payload.vehicleModel.strip()
                if payload.vehicleModel and payload.vehicleModel.strip()
                else ("Motocicleta" if is_moto else "Motocarro")
            )
            if payload.plate and payload.plate.strip():
                driver.plate = payload.plate.upper().strip()
            if payload.baseBarrio and payload.baseBarrio.strip():
                driver.base_barrio = payload.baseBarrio.strip()
            driver.intermunicipal = is_moto
            driver.services = json.dumps(services_list, ensure_ascii=False)

    db.commit()
    db.refresh(current_user)
    return build_user_profile(current_user, db)


@app.get("/", tags=["General"])
def root(db: Session = Depends(get_db)):
    drivers_count = db.query(Driver).count()
    open_orders_count = db.query(Order).filter(Order.status == "pendiente").count()
    return {
        "app": "MotoRed Sabanalarga API",
        "municipio": "Sabanalarga, Atlantico, Colombia",
        "status": "online",
        "storage": "SQL Server Express (MotoRedDB)",
        "driversCount": drivers_count,
        "openOrdersCount": open_orders_count,
    }


@app.post(
    "/api/auth/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Autenticacion"],
)
def register_user(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    if payload.role not in ("client", "driver"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El rol debe ser client o driver.",
        )

    clean_phone = payload.phone.strip()
    clean_email = (
        payload.email.strip().lower()
        if payload.email and payload.email.strip()
        else None
    )

    existing_phone = db.query(User).filter(User.phone == clean_phone).first()
    if existing_phone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe una cuenta registrada con este numero de telefono.",
        )

    if clean_email:
        existing_email = db.query(User).filter(User.email == clean_email).first()
        if existing_email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe una cuenta registrada con este correo electronico.",
            )

    if payload.role == "driver" and (not payload.plate or not payload.baseBarrio):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Los conductores deben registrar placa y barrio base.",
        )

    new_user = User(
        full_name=payload.fullName.strip(),
        phone=clean_phone,
        email=clean_email,
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(new_user)
    db.flush()

    if payload.role == "driver":
        is_moto = payload.vehicle == "moto"
        services_list = (
            ["Carrera urbana", "Mandado de compra", "Encomienda intermunicipal"]
            if is_moto
            else ["Carrera urbana", "Mandado de compra"]
        )
        new_driver = Driver(
            user_id=new_user.id,
            name=new_user.full_name,
            phone=new_user.phone,
            vehicle=payload.vehicle or "moto",
            vehicle_model=payload.vehicleModel or ("Motocicleta" if is_moto else "Motocarro"),
            plate=payload.plate.upper().strip(),
            base_barrio=payload.baseBarrio.strip(),
            status="disponible",
            is_online=True,
            rating=5.0,
            trips_count=0,
            intermunicipal=is_moto,
            services=json.dumps(services_list, ensure_ascii=False),
        )
        db.add(new_driver)

    db.commit()
    db.refresh(new_user)

    token = create_access_token(user_id=new_user.id, role=new_user.role)
    return {
        "accessToken": token,
        "tokenType": "bearer",
        "user": build_user_profile(new_user, db),
    }


@app.post("/api/auth/login", response_model=AuthTokenResponse, tags=["Autenticacion"])
def login_user(payload: UserLoginRequest, db: Session = Depends(get_db)):
    clean_identifier = payload.identifier.strip()

    user = (
        db.query(User)
        .filter(
            or_(
                User.phone == clean_identifier,
                User.email == clean_identifier.lower(),
            )
        )
        .first()
    )

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Celular, correo o contraseña incorrectos.",
        )

    token = create_access_token(user_id=user.id, role=user.role)
    return {
        "accessToken": token,
        "tokenType": "bearer",
        "user": build_user_profile(user, db),
    }


@app.get("/api/auth/me", response_model=AuthenticatedUserResponse, tags=["Autenticacion"])
def get_authenticated_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return build_user_profile(current_user, db)


@app.get("/api/drivers", response_model=List[DriverResponse], tags=["Conductores"])
def get_drivers(
    barrio: Optional[str] = Query(None, description="Filtrar por barrio o nombre"),
    vehicle: Optional[str] = Query(None, description="Filtrar por tipo: moto o motocarro"),
    status: Optional[str] = Query(None, description="Filtrar por estado: disponible o en_carrera"),
    db: Session = Depends(get_db),
):
    query = db.query(Driver)

    if barrio:
        search_term = f"%{barrio.strip()}%"
        query = query.filter(
            or_(Driver.base_barrio.ilike(search_term), Driver.name.ilike(search_term))
        )

    if vehicle and vehicle != "all":
        query = query.filter(Driver.vehicle == vehicle)

    if status and status != "all":
        query = query.filter(Driver.status == status)

    drivers = query.all()
    return [format_driver(d) for d in drivers]


@app.post(
    "/api/drivers",
    response_model=DriverResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Conductores"],
)
def register_driver(payload: DriverCreate, db: Session = Depends(get_db)):
    is_moto = payload.vehicle == "moto"
    services_list = (
        ["Carrera urbana", "Mandado de compra", "Encomienda intermunicipal"]
        if is_moto
        else ["Carrera urbana", "Mandado de compra"]
    )

    new_driver = Driver(
        name=payload.name,
        phone=payload.phone,
        vehicle=payload.vehicle,
        vehicle_model=payload.vehicleModel or ("Motocicleta" if is_moto else "Motocarro"),
        plate=payload.plate.upper(),
        base_barrio=payload.baseBarrio,
        status="disponible",
        rating=5.0,
        trips_count=0,
        intermunicipal=is_moto,
        services=json.dumps(services_list, ensure_ascii=False),
    )

    db.add(new_driver)
    db.commit()
    db.refresh(new_driver)
    return format_driver(new_driver)


@app.patch("/api/drivers/status", response_model=DriverStatusResponse, tags=["Conductores"])
def update_driver_status(
    payload: DriverStatusUpdateRequest,
    current_user: User = Depends(require_role("driver")),
    db: Session = Depends(get_db),
):
    driver = db.query(Driver).filter(Driver.user_id == current_user.id).first()
    if not driver:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se encontro una ficha de conductor asociada a esta cuenta.",
        )

    driver.is_online = payload.isOnline
    driver.status = "disponible" if payload.isOnline else "fuera_de_servicio"

    db.commit()
    db.refresh(driver)

    return {
        "driverId": driver.id,
        "isOnline": bool(driver.is_online),
        "status": driver.status,
    }


@app.get("/api/orders/my", response_model=List[ClientOrderWithProposals], tags=["Bolsa de Pedidos"])
def get_my_client_orders(
    current_user: User = Depends(require_role("client")),
    db: Session = Depends(get_db),
):
    all_orders = db.query(Order).order_by(Order.created_at.desc()).all()

    result = []
    for order in all_orders:
        if not _phones_belong_to_same_user(current_user.phone, order.client_phone):
            continue

        proposals = (
            db.query(Proposal)
            .filter(Proposal.order_id == order.id)
            .order_by(Proposal.created_at.asc())
            .all()
        )

        proposals_list = []
        for p in proposals:
            driver = None
            if p.driver_id:
                driver = db.query(Driver).filter(Driver.id == p.driver_id).first()
            if not driver and p.driver_plate:
                driver = db.query(Driver).filter(Driver.plate == p.driver_plate).first()

            proposals_list.append(
                ClientOrderProposalItem(
                    id=p.id,
                    driverId=p.driver_id,
                    driverName=p.driver_name,
                    driverPlate=p.driver_plate,
                    driverPhone=driver.phone if driver else None,
                    vehicle=driver.vehicle if driver else "moto",
                    vehicleModel=driver.vehicle_model if driver else None,
                    rating=float(driver.rating) if driver and driver.rating else 5.0,
                    baseBarrio=driver.base_barrio if driver else None,
                    proposedPrice=p.proposed_price,
                    estimatedTime=p.estimated_time,
                    createdAt=p.created_at,
                )
            )

        created_str = (
            order.created_at.strftime("%d/%m %I:%M %p")
            if order.created_at
            else "Reciente"
        )
        result.append(
            ClientOrderWithProposals(
                id=order.id,
                serviceType=order.service_type,
                clientName=order.client_name,
                clientPhone=order.client_phone,
                origin=order.origin,
                destination=order.destination,
                details=order.details or "",
                payment=order.payment,
                status=order.status,
                applicantsCount=order.applicants_count,
                createdAt=created_str,
                proposals=proposals_list,
            )
        )
    return result


@app.patch("/api/orders/{order_id}/accept/{proposal_id}", tags=["Bolsa de Pedidos"])
def accept_client_proposal(
    order_id: str,
    proposal_id: int,
    current_user: User = Depends(require_role("client")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"La orden {order_id} no existe.",
        )

    if not _phones_belong_to_same_user(current_user.phone, order.client_phone):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para gestionar esta solicitud.",
        )

    if order.status not in ("pendiente", "abierta"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Esta solicitud ya fue asignada o cerrada.",
        )

    selected_proposal = (
        db.query(Proposal)
        .filter(Proposal.id == proposal_id, Proposal.order_id == order.id)
        .first()
    )
    if not selected_proposal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La postulacion seleccionada ya no esta disponible.",
        )

    # Descarta las demas postulaciones para conservar unicamente al conductor elegido
    other_proposals = (
        db.query(Proposal)
        .filter(Proposal.order_id == order.id, Proposal.id != proposal_id)
        .all()
    )
    for other in other_proposals:
        db.delete(other)

    order.status = "asignada"
    order.applicants_count = 1
    db.commit()
    db.refresh(order)

    return {
        "success": True,
        "orderId": order.id,
        "proposalId": selected_proposal.id,
        "driverName": selected_proposal.driver_name,
        "status": order.status,
    }


@app.delete("/api/orders/{order_id}/proposals/{proposal_id}", tags=["Bolsa de Pedidos"])
def reject_client_proposal(
    order_id: str,
    proposal_id: int,
    current_user: User = Depends(require_role("client")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"La orden {order_id} no existe.",
        )

    if not _phones_belong_to_same_user(current_user.phone, order.client_phone):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para gestionar esta solicitud.",
        )

    if order.status not in ("pendiente", "abierta"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo puedes rechazar ofertas en solicitudes pendientes.",
        )

    proposal = (
        db.query(Proposal)
        .filter(Proposal.id == proposal_id, Proposal.order_id == order.id)
        .first()
    )
    if not proposal:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La postulacion no existe o ya fue eliminada.",
        )

    db.delete(proposal)
    order.applicants_count = max(0, order.applicants_count - 1)
    db.commit()

    return {
        "success": True,
        "orderId": order.id,
        "proposalId": proposal_id,
    }


@app.patch("/api/orders/{order_id}/cancel", tags=["Bolsa de Pedidos"])
def cancel_client_order(
    order_id: str,
    current_user: User = Depends(require_role("client")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"La orden {order_id} no existe.",
        )

    if not _phones_belong_to_same_user(current_user.phone, order.client_phone):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para cancelar esta solicitud.",
        )

    if order.status not in ("pendiente", "abierta"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo se pueden cancelar solicitudes que aun estan pendientes.",
        )

    order.status = "cancelada"
    db.commit()
    db.refresh(order)

    return {
        "success": True,
        "orderId": order.id,
        "status": order.status,
        "message": "Solicitud cancelada correctamente.",
    }


@app.get("/api/orders", response_model=List[OrderPublicResponse], tags=["Bolsa de Pedidos"])
def get_open_orders(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    current_user_id = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
        try:
            from jose import jwt
            from .auth import SECRET_KEY, ALGORITHM

            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            user_id = payload.get("sub")
            if user_id:
                current_user_id = int(user_id)
        except Exception:
            current_user_id = None

    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    return [format_public_order(o, current_user_id=current_user_id, db=db) for o in orders]


@app.post(
    "/api/orders",
    response_model=OrderPublicResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Bolsa de Pedidos"],
)
def create_order(payload: OrderCreate, db: Session = Depends(get_db)):
    new_id = f"ORD-{random.randint(100, 999)}"
    while db.query(Order).filter(Order.id == new_id).first():
        new_id = f"ORD-{random.randint(100, 999)}"

    new_order = Order(
        id=new_id,
        service_type=payload.serviceType,
        client_name=payload.clientName,
        client_phone=payload.clientPhone,
        origin=payload.origin,
        destination=payload.destination,
        details=payload.details,
        payment=payload.payment,
        status="pendiente",
        applicants_count=0,
    )

    db.add(new_order)
    db.commit()
    db.refresh(new_order)
    return format_public_order(new_order)


@app.post("/api/orders/{order_id}/apply", response_model=ProposalResponse, tags=["Bolsa de Pedidos"])
def apply_to_order(
    order_id: str,
    proposal: ProposalCreate,
    current_user: User = Depends(require_role("driver")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"La orden {order_id} no existe en la bolsa de pedidos.",
        )
    if order.status != "pendiente":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Esta solicitud ya no esta disponible para recibir postulaciones.",
        )

    driver_record = db.query(Driver).filter(Driver.user_id == current_user.id).first()
    driver_name = driver_record.name if driver_record else current_user.full_name
    driver_plate = (driver_record.plate if driver_record else proposal.driverPlate).upper().strip()
    price_str = proposal.price or "A convenir"

    filters = [Proposal.driver_plate == driver_plate]
    if driver_record:
        filters.append(Proposal.driver_id == driver_record.id)
        if driver_record.plate:
            filters.append(Proposal.driver_plate == driver_record.plate.upper().strip())

    existing_proposal = (
        db.query(Proposal)
        .filter(Proposal.order_id == order.id, or_(*filters))
        .first()
    )
    if existing_proposal:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya enviaste una postulacion para esta solicitud.",
        )

    new_proposal = Proposal(
        order_id=order.id,
        driver_id=driver_record.id if driver_record else None,
        driver_name=driver_name,
        driver_plate=driver_plate,
        proposed_price=price_str,
        estimated_time=proposal.time,
    )

    order.applicants_count += 1
    db.add(new_proposal)
    db.commit()

    message_text = (
        f"Hola {order.client_name}, te hablo de MotoRed Sabanalarga.\n\n"
        f"Me postulo para atender tu solicitud #{order.id} ({order.service_type}).\n"
        f"Tarifa propuesta: ${price_str} COP\n"
        f"Tiempo estimado de llegada: {proposal.time}\n"
        f"Conductor: {driver_name} (Placa {driver_plate})\n\n"
        f"Confirmamos el servicio?"
    )

    clean_phone = _normalize_phone_digits(order.client_phone)
    if not clean_phone.startswith("57"):
        clean_phone = f"57{clean_phone}"

    encoded_text = urllib.parse.quote(message_text)
    whatsapp_url = f"https://wa.me/{clean_phone}?text={encoded_text}"

    return {
        "success": True,
        "orderId": order.id,
        "clientName": order.client_name,
        "unmaskedClientPhone": order.client_phone,
        "priceProposed": price_str,
        "estimatedTime": proposal.time,
        "whatsappUrl": whatsapp_url,
        "messageText": message_text,
    }


@app.delete("/api/orders/{order_id}/apply", tags=["Bolsa de Pedidos"])
def cancel_proposal(
    order_id: str,
    current_user: User = Depends(require_role("driver")),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"La orden {order_id} no existe.",
        )

    driver_record = db.query(Driver).filter(Driver.user_id == current_user.id).first()
    cancel_filters = []
    if driver_record:
        cancel_filters.append(Proposal.driver_id == driver_record.id)
        if driver_record.plate:
            cancel_filters.append(Proposal.driver_plate == driver_record.plate.upper().strip())
    else:
        cancel_filters.append(Proposal.driver_name == current_user.full_name)

    existing_proposals = (
        db.query(Proposal)
        .filter(Proposal.order_id == order.id, or_(*cancel_filters))
        .all()
    )
    if not existing_proposals:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No tienes una postulacion activa en esta solicitud.",
        )

    for p in existing_proposals:
        db.delete(p)

    order.applicants_count = max(0, order.applicants_count - len(existing_proposals))
    db.commit()

    return {"success": True, "orderId": order.id, "message": "Postulacion cancelada exitosamente."}