import { apiResponse, asyncHandler } from "../helpers/asyncHandler.js";
import { ApiError } from "../helpers/error.js";
import { generateUniqueSlug } from "../helpers/helpers.js";
import { prisma } from "../lib/prisma.js";

export const getAllOrganizations = asyncHandler(async (req, res) => {
    const organizations = await prisma.organization.findMany({
        where: { deletedAt: null },
    });

    if (!organizations) throw ApiError.notFound('No organizations found');

    if (organizations.length === 0) {
        return apiResponse(res, 200, false, 'No organizations found', []);
    }

    return apiResponse(res, 200, true, 'Organizations fetched successfully', organizations);
});

export const createOrganization = asyncHandler(async (req, res) => {
    const { name, email, phone, logoUrl, isActive } = req.body;

    if (!name || !email) throw ApiError.badRequest('Organization name and email are required');

    const existingOrganization = await prisma.organization.findUnique({
        where: { email },
    });

    if (existingOrganization) throw ApiError.conflict('Organization already exists with this email');

    const uniqueSlug = await generateUniqueSlug(name, prisma.organization, null, null);

    const organization = await prisma.$transaction(async (tx) => {
        const result = await tx.organization.create({
            data: {
                name,
                email,
                slug: uniqueSlug,
                isActive: isActive ?? true,
                phone: phone ?? '',
                logoUrl: logoUrl ?? '',
            },
        });

        await tx.auditLog.create({
            data: {
                action: "organization:create",
                entityType: "organization",
                entityId: result.id,
                userId: req.user?.id ?? null,
                organizationId: result.id,
                oldValues: {},
                newValues: result,
                ipAddress: req.ip ?? '',
            }
        });

        return result;
    });

    return apiResponse(res, 201, true, 'Organization created successfully', organization);
});

export const getOrganizationBySlug = asyncHandler(async (req, res) => {
    const { slug } = req.params;

    if (!slug) throw ApiError.badRequest('Slug is required');

    const organization = await prisma.organization.findUnique({
        where: { slug, deletedAt: null },
    });

    if (!organization) throw ApiError.notFound('Organization not found');
    return apiResponse(res, 200, true, 'Organization fetched successfully', organization);
});

export const updateOrganization = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!id) throw ApiError.badRequest('Organization ID is required');

    const { name, email, phone, logoUrl, isActive } = req.body;

    const existingOrganization = await prisma.organization.findUnique({
        where: { id, deletedAt: null },
    });

    if (!existingOrganization) throw ApiError.notFound('Organization not found');
    console.log(existingOrganization)

    if (Object.keys(req.body).length === 0) throw ApiError.badRequest('No fields to update');

    const updateData = {};

    if (name) {
        updateData.name = name;
        updateData.slug = await generateUniqueSlug(name, prisma.organization, id, null);
    };

    if (email) {
        const existingEmail = await prisma.organization.findUnique({
            where: { email, id: { not: id } },
        });

        if (existingEmail) throw ApiError.conflict('Organization already exists with this email');
        updateData.email = email;
    };

    if (phone) updateData.phone = phone;
    if (logoUrl) updateData.logoUrl = logoUrl;
    if (isActive) updateData.isActive = isActive;


    const organization = await prisma.$transaction(async (tx) => {
        const result = await tx.organization.update({
            where: { id },
            data: updateData,
        });

        await tx.auditLog.create({
            data: {
                action: "organization:update",
                entityType: "organization",
                entityId: result.id,
                userId: req.user?.id ?? null,
                organizationId: result.id,
                oldValues: existingOrganization,
                newValues: result,
                ipAddress: req.ip ?? '',
            }
        });

        return result;
    });

    return apiResponse(res, 200, true, 'Organization updated successfully', organization);
});

export const deleteOrganization = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!id) throw ApiError.badRequest('Organization ID is required');

    const existingOrganization = await prisma.organization.findUnique({
        where: { id, deletedAt: null },
    });

    if (!existingOrganization) throw ApiError.notFound('Organization not found');

    const organization = await prisma.$transaction(async (tx) => {
        const result = await tx.organization.update({
            where: { id },
            data: {
                deletedAt: new Date(),
                isActive: false,
            },
        });

        await tx.auditLog.create({
            data: {
                action: "organization:delete",
                entityType: "organization",
                entityId: result.id,
                userId: req.user?.id ?? null,
                organizationId: result.id,
                oldValues: existingOrganization,
                newValues: result,
                ipAddress: req.ip ?? '',
            }
        });

        return result;
    });

    return apiResponse(res, 200, true, 'Organization deleted successfully', organization);
});
