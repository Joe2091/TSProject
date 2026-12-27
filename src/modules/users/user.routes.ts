import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { errorResponseSchema } from '../../shared/error-handler.ts';
import {
  createUserBodySchema,
  listUsersQuerySchema,
  toUserResponse,
  updateUserBodySchema,
  userListResponseSchema,
  userParamsSchema,
  userResponseSchema,
} from './user.schemas.ts';
import type { UserService } from './user.service.ts';

const tags = ['users'];

/** Translates between HTTP and the service. Rules belong in the service. */
export function userRoutes(service: UserService): FastifyPluginCallbackZod {
  return (app, _options, done) => {
    app.get(
      '',
      {
        schema: {
          tags,
          querystring: listUsersQuerySchema,
          response: { 200: userListResponseSchema, 400: errorResponseSchema },
        },
      },
      async (request) => {
        const { items, total } = await service.list(request.query);
        return { items: items.map(toUserResponse), total };
      },
    );

    app.get(
      '/:id',
      {
        schema: {
          tags,
          params: userParamsSchema,
          response: {
            200: userResponseSchema,
            400: errorResponseSchema,
            404: errorResponseSchema,
          },
        },
      },
      async (request) => toUserResponse(await service.get(request.params.id)),
    );

    app.post(
      '',
      {
        schema: {
          tags,
          body: createUserBodySchema,
          response: {
            201: userResponseSchema,
            400: errorResponseSchema,
            409: errorResponseSchema,
          },
        },
      },
      async (request, reply) => {
        const user = await service.create(request.body);
        return reply.code(201).send(toUserResponse(user));
      },
    );

    app.patch(
      '/:id',
      {
        schema: {
          tags,
          params: userParamsSchema,
          body: updateUserBodySchema,
          response: {
            200: userResponseSchema,
            400: errorResponseSchema,
            404: errorResponseSchema,
            409: errorResponseSchema,
          },
        },
      },
      async (request) =>
        toUserResponse(await service.update(request.params.id, request.body)),
    );

    app.delete(
      '/:id',
      {
        schema: {
          tags,
          params: userParamsSchema,
          response: {
            204: z.undefined(),
            400: errorResponseSchema,
            404: errorResponseSchema,
          },
        },
      },
      async (request, reply) => {
        await service.delete(request.params.id);
        return reply.code(204).send();
      },
    );

    done();
  };
}
